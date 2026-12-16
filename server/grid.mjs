import { createCanvas } from '@napi-rs/canvas'

function peaks(scores, threshold, maxGap) {
  const runs = []
  let previous = -Infinity
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] < threshold) continue
    if (i - previous > maxGap) runs.push(i)
    else if (scores[i] > scores[runs.at(-1)]) runs[runs.length - 1] = i
    previous = i
  }
  return runs
}

function tableLines(canvas) {
  const { width, height } = canvas
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
  const dark = (x, y) => data[(y * width + x) * 4] < 150
  const horizontal = new Uint32Array(height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (dark(x, y)) horizontal[y] += 1
  }
  const topScore = Math.max(...horizontal)
  if (topScore < width * 0.33) return { lines: [], dark }
  return { lines: peaks(horizontal, topScore * 0.62, 7), dark }
}

export function scanGrid(original) {
  const { lines } = tableLines(original)
  // Crop long horizontal lines together, leaving other document types at full size.
  if (lines.length < 5 || lines.at(-1) - lines[0] < original.height * 0.25) {
    return { canvas: original, rows: [] }
  }
  // Keep the timetable heading, where the default classroom is usually printed.
  const top = Math.max(0, lines[0] - Math.round(original.height * 0.065))
  const bottom = Math.min(original.height, lines.at(-1) + 12)
  const canvas = createCanvas(original.width, bottom - top)
  canvas
    .getContext('2d')
    .drawImage(original, 0, top, original.width, canvas.height, 0, 0, canvas.width, canvas.height)
  const cropped = tableLines(canvas)
  const rows = []
  for (let i = 1; i < cropped.lines.length; i++) {
    const first = cropped.lines[i - 1],
      last = cropped.lines[i]
    if (last - first < 14) continue
    const vertical = new Uint32Array(canvas.width)
    for (let x = 0; x < canvas.width; x++) {
      for (let y = first + 4; y < last - 4; y++) if (cropped.dark(x, y)) vertical[x] += 1
    }
    rows.push({
      top: first / canvas.height,
      bottom: last / canvas.height,
      lines: peaks(vertical, (last - first - 8) * 0.68, 7).map((x) => x / canvas.width),
    })
  }
  // The coordinates retain the table structure. Removing the thin rules makes scan text clearer.
  const context = canvas.getContext('2d')
  context.fillStyle = '#FFFFFF'
  for (const line of cropped.lines) context.fillRect(0, line - 3, canvas.width, 7)
  for (const row of rows) {
    const top = Math.round(row.top * canvas.height)
    const height = Math.round(row.bottom * canvas.height) - top
    for (const x of row.lines) context.fillRect(Math.round(x * canvas.width) - 3, top, 7, height)
  }
  return { canvas, rows }
}
