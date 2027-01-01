import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomBytes } from 'node:crypto'
import qrcode from 'qrcode-generator'
import jsQR from 'jsqr'
import { readShareCode, createTimetableCodes, TimetableQrReader } from '../src/timetableQr.ts'
import { exportText, importText, mergeSchedule, sample } from '../src/model.ts'

test('shares a full week in a QR code and gives the imported classes fresh IDs', () => {
  const { classes } = sample(new Date(2026, 11, 16))
  const details = classes.map(({ id, ...lecture }) => lecture)
  const codes = createTimetableCodes(exportText(details, true))
  assert.equal(codes.length, 1)
  const qr = qrcode(0, 'M')
  qr.addData(codes[0], 'Byte')
  qr.make()
  assert.ok(qr.getModuleCount() <= 89)
  const scale = 4
  const size = (qr.getModuleCount() + 8) * scale
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < qr.getModuleCount(); y++) {
    for (let x = 0; x < qr.getModuleCount(); x++) {
      if (!qr.isDark(y, x)) continue
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const offset = (((y + 4) * scale + dy) * size + (x + 4) * scale + dx) * 4
          pixels.fill(0, offset, offset + 3)
        }
      }
    }
  }
  const scanned = jsQR(pixels, size, size, { inversionAttempts: 'dontInvert' })
  assert.equal(scanned?.data, codes[0])
  const imported = importText(new TimetableQrReader().add(scanned.data).text)
  assert.deepEqual(
    imported.map(({ id, ...lecture }) => lecture),
    details,
  )
  assert.notEqual(imported[0].id, classes[0].id)
  assert.equal(mergeSchedule(classes, imported).length, classes.length)
})

test('scans a long timetable out of order and ignores duplicate parts and other timetables', () => {
  const { classes } = sample(new Date(2026, 11, 16))
  const details = classes.map(({ id, ...lecture }) => ({
    ...lecture,
    faculty: randomBytes(35).toString('hex'),
  }))
  const codes = createTimetableCodes(exportText(details, true))
  assert.ok(codes.length > 1)
  const reader = new TimetableQrReader()
  const last = codes.at(-1)
  assert.equal(reader.add(last).received, 1)
  assert.equal(reader.add(last).received, 1)
  assert.throws(
    () => reader.add(createTimetableCodes(exportText(classes, true))[0]),
    /another timetable/,
  )
  let result
  for (const part of codes.slice(0, -1)) result = reader.add(part)
  assert.deepEqual(
    importText(result.text).map(({ id, ...lecture }) => lecture),
    details,
  )
})

test('rejects foreign and damaged QR codes', () => {
  const reader = new TimetableQrReader()
  assert.throws(() => reader.add('https://example.com'), /OnTrack timetable/)
  const [code] = createTimetableCodes('test')
  const altered = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A')
  assert.throws(() => reader.add(altered), /could not be read/)
})

test('pasted timetable code handles multipart transfers and rejects missing or damaged data', () => {
  const text = randomBytes(1500).toString('hex')
  const codes = createTimetableCodes(text)
  assert.ok(codes.length > 1)
  assert.equal(readShareCode(' ' + codes.join('\r\n') + ' '), text)
  assert.throws(() => readShareCode(codes[0]))
  assert.throws(() => readShareCode(codes.join('\n') + 'x'))
  assert.throws(() => readShareCode('wrong'))
})
