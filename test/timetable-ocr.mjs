import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractTimetable } from '../server/timetable.mjs'
import { readPage } from '../server/paddleocr.mjs'

function box(text, x, y) {
  return {
    text_prediction: { text },
    bounding_box: {
      points: [
        { x: x - 0.008, y: y - 0.004 },
        { x: x + 0.008, y: y - 0.004 },
        { x: x + 0.008, y: y + 0.004 },
        { x: x - 0.008, y: y + 0.004 },
      ],
    },
  }
}

test('uses the grid to separate adjacent batches and associate room rows with the preceding subject', () => {
  for (const prefix of ['F', 'B']) {
    const rows = [
      { top: 0, bottom: 0.1, lines: [0.1, 0.2, 0.4, 0.6] },
      { top: 0.1, bottom: 0.25, lines: [0.1, 0.2, 0.3, 0.4, 0.6] },
      { top: 0.25, bottom: 0.4, lines: [0.1, 0.2, 0.3, 0.4, 0.6] },
      { top: 0.4, bottom: 0.52, lines: [0.1, 0.2, 0.4, 0.6] },
      { top: 0.52, bottom: 0.65, lines: [0.1, 0.2, 0.4, 0.6] },
    ]
    const detections = [
      box('Monday', 0.29, 0.05),
      box('Tuesday', 0.5, 0.05),
      box('8.00-9.00', 0.15, 0.16),
      box('PA', 0.25, 0.15),
      box('[ARA]', 0.25, 0.19),
      box('DWM', 0.35, 0.15),
      box('[BBO]', 0.35, 0.19),
      box('9:00-10:00', 0.15, 0.31),
      box(prefix + '1', 0.25, 0.3),
      box('CL-506', 0.25, 0.34),
      box(prefix + '2', 0.35, 0.3),
      box('CL-505', 0.35, 0.34),
      box('12:00-1:00', 0.15, 0.46),
      box('OS', 0.29, 0.46),
      box('1:00-2:00', 0.15, 0.56),
      box('Break', 0.29, 0.56),
      box('PAI', 0.5, 0.56),
      box('CR-501', 0.5, 0.6),
    ]
    const { classes, unresolved } = extractTimetable([{ rows, detections }])
    assert.equal(unresolved, 0)
    assert.deepEqual(
      classes.map((c) => [c.subject, c.room, c.start, c.end, c.batches]),
      [
        ['PA', 'CL 506', 480, 600, [prefix + '1']],
        ['DWM', 'CL 505', 480, 600, [prefix + '2']],
        ['OS', 'TBA', 720, 780, []],
        ['PAI', 'CR 501', 780, 840, []],
      ],
    )
  }
})

test('uses the catalog PaddleOCR endpoint, private bearer auth and the documented image contract', async () => {
  const detection = box('Monday', 0.25, 0.05)
  const result = await readPage(Buffer.from([1, 2, 3]), {
    token: 'mock-token',
    signal: AbortSignal.timeout(1000),
    request: async (url, request) => {
      assert.equal(url.href, 'https://ai.api.nvidia.com/v1/cv/baidu/paddleocr')
      assert.equal(request.headers.Authorization, 'Bearer mock-token')
      assert.equal(request.redirect, 'error')
      assert.deepEqual(JSON.parse(request.body), {
        input: [{ type: 'image_url', url: 'data:image/jpeg;base64,AQID' }],
      })
      return Response.json({ data: [{ text_detections: [detection] }] })
    },
  })
  assert.deepEqual(result, [detection])
})
