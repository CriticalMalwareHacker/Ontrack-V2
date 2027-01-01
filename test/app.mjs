import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  empty,
  clock,
  weekday,
  nextLecture,
  validate,
  plus,
  dateKey,
  stats,
  hours,
  period,
  setMark,
  sessions,
  exportText,
  importText,
  fillMissingRoom,
  mergeSchedule,
  sample,
} from '../src/model.ts'
import { floors, searchRooms } from '../src/floors.ts'
const monday = new Date(2026, 11, 14, 10, 0),
  key = dateKey(monday)
const c = { id: '1', day: 0, start: 600, end: 660, subject: 'DBMS', room: 'CR 604', faculty: 'A' }
test('clocks and local dates', () => {
  assert.equal(clock(0), '12:00 AM')
  assert.equal(clock(780), '01:00 PM')
  assert.equal(weekday(monday), 0)
  assert.equal(key, '2026-12-14')
  assert.equal(dateKey(plus(monday, 18)), '2027-01-01')
})
test('next class includes current session then rolls to next week', () => {
  assert.equal(nextLecture([c], monday).offset, 0)
  assert.equal(nextLecture([c], new Date(2026, 11, 14, 11)).offset, 7)
  assert.equal(nextLecture([], monday), undefined)
})
test('rejects overlaps but allows adjacent sessions and editing same class', () => {
  assert.equal(validate(c, [c]), '')
  assert.ok(validate({ ...c, id: '2' }, [c]))
  assert.equal(validate({ ...c, id: '2', start: 660, end: 725 }, [c]), '')
  assert.ok(validate({ ...c, start: 660 }, []))
})
test('record survives changing or deleting the weekly session', () => {
  const marks = setMark([], c, key, true)
  const data = { ...empty, marks, classes: [{ ...c, subject: 'New' }] }
  assert.deepEqual(sessions(data, monday), marks)
  assert.deepEqual(sessions({ ...data, classes: [] }, monday), marks)
  assert.equal(setMark(marks, c, key, false).length, 1)
  assert.equal(setMark(marks, c, key, null).length, 0)
})
test('PDF room updates fill only a matching TBA class and preserve its ID', () => {
  const existing = [{ ...c, room: 'TBA' }]
  const incoming = { ...c, id: 'ocr', subject: 'dbms', room: 'CR 502', faculty: 'OCR' }
  assert.deepEqual(fillMissingRoom(existing, incoming), [{ ...c, room: 'CR 502' }])
  assert.equal(existing[0].room, 'TBA')
  assert.equal(fillMissingRoom([c], incoming), undefined)
  assert.equal(fillMissingRoom(existing, { ...incoming, day: 1 }), undefined)
})
test('margin uses unrounded ratio and handles no marks', () => {
  const present = { ...c, present: true, date: key },
    absent = { ...present, present: false }
  assert.equal(stats([]).pct, null)
  assert.equal(stats([present, present, present]).margin, 1)
  assert.equal(stats([present, present, absent]).margin, -1)
  assert.equal(stats([present, absent], 80).margin, -3)
})
test('weekly and monthly boundaries', () => {
  const marks = [-1, 0, 6, 7, 18].map((n) => ({
    ...c,
    date: dateKey(plus(monday, n)),
    present: true,
  }))
  assert.equal(period(marks, monday, false).length, 2)
  assert.equal(period(marks, monday, true).length, 4)
})
test('round trip, deduplication, invalid files and conflicts', () => {
  const list = importText(exportText([c]))
  assert.equal(list[0].room, c.room)
  assert.notEqual(list[0].id, c.id)
  assert.deepEqual(mergeSchedule([c], list), [c])
  assert.throws(() => mergeSchedule([c], [{ ...list[0], subject: 'Java' }]))
  assert.throws(() => importText(exportText([c, c])))
  assert.throws(() => importText('{'))
  assert.throws(() => importText(exportText([{ ...c, start: '9' }])))
})
test('ten plans and normalized room search', () => {
  assert.equal(floors.length, 10)
  assert.equal(searchRooms('E. CR604')[0].i, 7)
  assert.equal(searchRooms('mini auditorium')[0].i, 0)
  assert.equal(searchRooms('robotics')[0].name, 'Robotics Lab')
  for (const room of new Set(sample(monday).classes.map((c) => c.room)))
    assert.ok(searchRooms(room).length)
})

test('mapped attendance uses recorded minutes across dates', () => {
  const two = { ...c, end: 720 }
  let marks = setMark([], two, key, true)
  marks = setMark(marks, two, dateKey(plus(monday, 7)), false)
  const s = stats(marks, 75, true)
  assert.deepEqual([hours(s.total), hours(s.attended), hours(s.missed), s.pct], [4, 2, 2, 50])
  marks = setMark(marks, { ...c, end: 630 }, key, true)
  assert.equal(stats(marks, 75, true).pct, 20)
  assert.equal(stats(marks).pct, 50)
  assert.equal(stats([], 75, true).pct, null)
})
