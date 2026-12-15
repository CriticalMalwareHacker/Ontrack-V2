import { createCanvas } from '@napi-rs/canvas'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { fileURLToPath } from 'node:url'
import { scanGrid } from './grid.mjs'

const root = new URL('../../', import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'))
const resource = (dir) => fileURLToPath(new URL(dir + '/', root)).replaceAll('\\', '/')
const maxPages = 4
// NVIDIA's inline image limit is 180,000 base64 characters.
const inlineLimit = 134_000

function encodePage(canvas) {
  let resized = canvas
  for (const scale of [1, 0.84, 0.68, 0.54]) {
    if (scale !== 1) {
      resized = createCanvas(Math.ceil(canvas.width * scale), Math.ceil(canvas.height * scale))
      resized.getContext('2d').drawImage(canvas, 0, 0, resized.width, resized.height)
    }
    for (const quality of [88, 76, 62]) {
      const jpeg = resized.toBuffer('image/jpeg', quality)
      if (jpeg.length < inlineLimit) return jpeg
    }
  }
  throw Error('A rendered page is too large for PaddleOCR. Try cropping the PDF.')
}

export async function* renderPages(bytes, signal, { inline = false } = {}) {
  const task = getDocument({
    data: Uint8Array.from(bytes),
    isEvalSupported: false,
    disableFontFace: true,
    maxImageSize: 20_000_000,
    canvasMaxAreaInBytes: 80_000_000,
    cMapUrl: resource('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: resource('standard_fonts'),
    wasmUrl: resource('wasm'),
  })
  try {
    let document
    try {
      document = await task.promise
    } catch (error) {
      if (error.name === 'PasswordException')
        throw Error('Choose a PDF without password protection.')
      throw Error('This PDF could not be opened.')
    }
    if (document.numPages > maxPages) throw Error('Choose a timetable PDF with up to 4 pages.')
    for (let n = 1; n <= document.numPages; n += 1) {
      signal.throwIfAborted()
      const page = await document.getPage(n)
      const size = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: 2048 / Math.max(size.width, size.height) })
      const canvas = createCanvas(
        Math.max(1, Math.ceil(viewport.width)),
        Math.max(1, Math.ceil(viewport.height)),
      )
      const request = page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport })
      const cancelRender = () => request.cancel()
      signal.addEventListener('abort', cancelRender, { once: true })
      try {
        await request.promise
        signal.throwIfAborted()
        const grid = scanGrid(canvas)
        yield {
          image: inline ? encodePage(grid.canvas) : grid.canvas.toBuffer('image/jpeg', 95),
          rows: grid.rows,
        }
      } finally {
        signal.removeEventListener('abort', cancelRender)
        page.cleanup()
      }
    }
  } finally {
    await task.destroy()
  }
}
