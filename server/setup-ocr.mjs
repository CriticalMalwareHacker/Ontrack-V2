import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const project = new URL('../', import.meta.url)
const cwd = fileURLToPath(project)
const venvPath =
  process.platform === 'win32' ? '.venv-ocr/Scripts/python.exe' : '.venv-ocr/bin/python'
execFileSync(
  process.env.OCR_SETUP_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
  ['-m', 'venv', '.venv-ocr'],
  { cwd, stdio: 'inherit' },
)
const python = fileURLToPath(new URL(venvPath, project))
execFileSync(python, ['-m', 'pip', 'install', '-r', 'server/requirements-ocr.txt'], {
  cwd,
  stdio: 'inherit',
})
execFileSync(python, ['server/local_ocr.py'], { cwd, stdio: ['ignore', 'inherit', 'inherit'] })
