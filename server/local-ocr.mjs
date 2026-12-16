import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./local_ocr.py', import.meta.url))
const venv =
  process.platform === 'win32'
    ? '../.venv-ocr-lite/Scripts/python.exe'
    : '../.venv-ocr-lite/bin/python'
let worker

function startWorker() {
  const python = process.env.OCR_PYTHON || fileURLToPath(new URL(venv, import.meta.url))
  const child = spawn(python, ['-u', script], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const started = { child, output, error: undefined }
  child.on('error', (error) => {
    started.error = error
  })
  child.stdin.on('error', (error) => {
    started.error = error
  })
  child.once('close', () => {
    if (worker === started) worker = undefined
  })
  return started
}

async function response(current) {
  const { value, done } = await current.output.next()
  if (done) {
    if (current.error?.code === 'ENOENT')
      throw Error('Local PaddleOCR is missing. Run npm run ocr:setup.')
    throw Error('Local PaddleOCR could not start or stopped. Check the OCR server console.')
  }
  return JSON.parse(value)
}

export async function readLocalPage(image, { signal }) {
  signal.throwIfAborted()
  const starting = !worker
  const current = (worker ??= startWorker())
  const stop = () => {
    if (worker === current) worker = undefined
    current.child.kill()
  }
  signal.addEventListener('abort', stop, { once: true })
  try {
    if (starting && !(await response(current)).ready)
      throw Error('Local PaddleOCR could not start.')
    signal.throwIfAborted()
    current.child.stdin.write(image.toString('base64') + '\n')
    const result = await response(current)
    if (!Array.isArray(result.detections))
      throw Error(result.error || 'Local PaddleOCR returned no text boxes.')
    return result.detections
  } catch (error) {
    stop()
    throw error
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
