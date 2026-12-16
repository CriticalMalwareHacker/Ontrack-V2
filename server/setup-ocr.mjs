import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const project = new URL('../', import.meta.url)
const cwd = fileURLToPath(project)
const venvPath =
  process.platform === 'win32' ? '.venv-ocr-lite/Scripts/python.exe' : '.venv-ocr-lite/bin/python'
const python = fileURLToPath(new URL(venvPath, project))
if (!existsSync(python)) {
  execFileSync(
    process.env.OCR_SETUP_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
    ['-m', 'venv', '.venv-ocr-lite'],
    { cwd, stdio: 'inherit' },
  )
}
try {
  execFileSync(python, ['-m', 'pip', '--version'], { cwd, stdio: 'ignore' })
} catch {
  execFileSync(python, ['-m', 'ensurepip'], { cwd, stdio: 'inherit' })
}
execFileSync(
  python,
  ['-m', 'pip', 'install', '--no-cache-dir', '-r', 'server/requirements-ocr.txt'],
  {
    cwd,
    stdio: 'inherit',
  },
)
execFileSync(python, ['server/local_ocr.py'], { cwd, stdio: ['ignore', 'inherit', 'inherit'] })
