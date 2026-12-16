import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { readPage } from './paddleocr.mjs'
import { readLocalPage } from './local-ocr.mjs'
import { renderPages } from './pdf.mjs'
import { extractTimetable } from './timetable.mjs'

const host = process.env.OCR_HOST || '127.0.0.1'
const port = Number(process.env.OCR_PORT || 8787)
const allowedHosts = new Set([host + ':' + port])
if (host === '127.0.0.1') allowedHosts.add('localhost:' + port)
const webOrigins = new Set([
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  process.env.OCR_WEB_ORIGIN,
])
const limit = 10 * 1024 * 1024
const previewPaths = ['../../OnTrack-Preview.html', '../OnTrack-Preview.html']
let active = false
const useNvidia = process.env.OCR_PROVIDER === 'nvidia'

function json(res, status, body) {
  if (res.destroyed) return
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function handle(req, res, recognize) {
  if (!allowedHosts.has(req.headers.host))
    return json(res, 403, { error: 'Unexpected server address.' })
  const origin = req.headers.origin
  if (origin) {
    if (origin !== 'http://' + req.headers.host && !webOrigins.has(origin)) {
      return json(res, 403, { error: 'This browser origin is not allowed by the OCR server.' })
    }
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }

  if (req.method === 'GET' && req.url === '/') {
    for (const path of previewPaths) {
      const html = await readFile(new URL(path, import.meta.url), 'utf8').catch(() => null)
      if (!html) continue
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      return res.end(
        html.replace('</head>', '<meta name="ontrack-ocr-server" content="same-origin"></head>'),
      )
    }
    return json(res, 404, { error: 'Run npm run web to open OnTrack.' })
  }
  if (req.url !== '/api/timetable/ocr') return json(res, 404, { error: 'Route not found.' })
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    return res.end()
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Upload a PDF using POST.' })
  if (req.headers['content-type'] !== 'application/pdf') {
    return json(res, 415, { error: 'Choose a PDF file.' })
  }
  const token = process.env.NVIDIA_API_KEY?.trim()
  if (useNvidia && !token) {
    return json(res, 503, { error: 'Set NVIDIA_API_KEY in .env.ocr and restart the OCR server.' })
  }
  if (Number(req.headers['content-length']) > limit)
    return json(res, 413, { error: 'Choose a PDF up to 10 MB.' })
  if (active)
    return json(res, 429, {
      error: 'The OCR server is already processing a PDF. Try again shortly.',
    })

  active = true
  const disconnect = new AbortController()
  res.once('close', () => disconnect.abort())
  const signal = AbortSignal.any([
    disconnect.signal,
    AbortSignal.timeout(useNvidia ? 120_000 : 300_000),
  ])
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length
      if (size > limit) {
        req.resume()
        res.setHeader('Connection', 'close')
        return json(res, 413, { error: 'Choose a PDF up to 10 MB.' })
      }
      chunks.push(chunk)
    }
    const pdf = Buffer.concat(chunks)
    if (!/^%PDF-\d\.\d/.test(pdf.subarray(0, 8).toString('ascii'))) {
      return json(res, 415, { error: 'This file does not appear to be a PDF.' })
    }
    const pages = []
    for await (const { image, rows } of renderPages(pdf, signal, { inline: useNvidia })) {
      const detections = await recognize(image, { token, signal })
      pages.push({ detections, rows })
    }
    const result = extractTimetable(pages)
    if (result.classes.length === 0) {
      return json(res, 422, {
        error: 'No classes with readable weekdays and times were found in this PDF.',
      })
    }
    return json(res, 200, result)
  } catch (error) {
    if (signal.aborted)
      return json(res, 504, {
        error: useNvidia
          ? 'NVIDIA PaddleOCR did not respond in time.'
          : 'Local PaddleOCR timed out. Check the OCR server console.',
      })
    return json(res, 502, {
      error: error instanceof Error ? error.message : 'Could not read the PDF.',
    })
  } finally {
    active = false
  }
}

export function createOcrServer(recognize = useNvidia ? readPage : readLocalPage) {
  return createServer({ requestTimeout: 120_000 }, (req, res) => {
    void handle(req, res, recognize).catch(() =>
      json(res, 500, { error: 'The OCR server could not process this request.' }),
    )
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  createOcrServer().listen(port, host, () => {
    console.log('OnTrack OCR listening at http://' + host + ':' + port)
  })
}
