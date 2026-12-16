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

test('recovers scanned rooms and faculty initials, and keeps an unclear split class for review', () => {
  const rows = [
    { top: 0, bottom: 0.1, lines: [0.1, 0.2, 0.4, 0.6] },
    { top: 0.1, bottom: 0.25, lines: [0.1, 0.2, 0.3, 0.4, 0.6] },
    { top: 0.25, bottom: 0.4, lines: [0.1, 0.2, 0.31, 0.6] },
  ]
  const detections = [
    box('Monday', 0.3, 0.05),
    box('Tuesday', 0.5, 0.05),
    box('8:00-9:00', 0.15, 0.16),
    box('P&S (HGH', 0.25, 0.15),
    box('OOP [VNS', 0.35, 0.15),
    box('CS 101', 0.5, 0.15),
    box('9:00-10:00', 0.15, 0.31),
    box('F l C1—5O6', 0.25, 0.32),
    box('502', 0.35, 0.32),
    box('CR 501', 0.5, 0.32),
  ]
  const { classes, unresolved } = extractTimetable([{ rows, detections }])
  assert.equal(unresolved, 1)
  assert.deepEqual(
    classes.map((c) => [
      c.subject,
      c.faculty,
      c.room,
      c.start,
      c.end,
      c.batches,
      c.needsBatch ?? false,
    ]),
    [
      ['P&S', 'HGH', 'CL 506', 480, 600, ['F1'], false],
      ['OOP', 'VNS', '502', 480, 600, [], true],
      ['CS 101', '', 'TBA', 480, 540, [], false],
    ],
  )
})

test('fills missing rooms from the timetable heading and preserves rooms in class cells', () => {
  const rows = [
    { top: 0.08, bottom: 0.15, lines: [0.1, 0.2, 0.4, 0.6] },
    { top: 0.15, bottom: 0.3, lines: [0.1, 0.2, 0.4, 0.6] },
  ]
  const detections = [
    box('A.Y. 2025-26', 0.35, 0.02),
    box('CR:', 0.42, 0.06),
    box('502', 0.46, 0.06),
    box('Monday', 0.3, 0.12),
    box('Tuesday', 0.5, 0.12),
    box('8:00-9:00', 0.15, 0.2),
    box('OS', 0.3, 0.2),
    box('OOP', 0.5, 0.2),
    box('CL-506', 0.5, 0.24),
  ]
  const rooms = (page) => extractTimetable([page]).classes.map((lecture) => lecture.room)
  assert.deepEqual(rooms({ rows, detections }), ['CR 502', 'CL 506'])
  assert.deepEqual(rooms({ rows, detections: detections.slice(3) }), ['TBA', 'CL 506'])
})
