export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export type Lecture = {
  id: string
  day: number
  subject: string
  room: string
  faculty: string
  start: number
  end: number
}
export type Mark = Lecture & { date: string; present: boolean }
export type Profile = { name: string; semester: string }
export type Data = {
  courseHours: Record<string, number>
  classes: Lecture[]
  marks: Mark[]
  profile: Profile
  dark: boolean
  lead: number
  reminders: boolean
  target: number
  events: CampusEvent[]
}
export type CampusEvent = { title: string; date: string; room: string; description: string }
export const empty: Data = {
  courseHours: {},
  classes: [],
  marks: [],
  profile: { name: '', semester: '' },
  dark: true,
  lead: 10,
  reminders: false,
  target: 75,
  events: [],
}
export const pad = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
export function plus(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)
}
export const weekday = (d: Date) => (d.getDay() + 6) % 7
export const monday = (d: Date) => plus(d, -weekday(d))
export const longDate = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
export const clock = (minutes: number) =>
  pad(Math.floor(minutes / 60) % 12 || 12) +
  ':' +
  pad(minutes % 60) +
  (minutes >= 720 ? ' PM' : ' AM')
export const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes()
export const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
export const byDay = (list: Lecture[], day: number) =>
  list.filter((c) => c.day === day).sort((a, b) => a.start - b.start)
export function nextLecture(list: Lecture[], now: Date) {
  for (let i = 0; i <= 7; i++) {
    let date = plus(now, i)
    let lecture = byDay(list, weekday(date)).find((c) => i > 0 || c.end > minutes(now))
    if (lecture) return { lecture, date, offset: i }
  }
}
export function validate(c: Lecture, others: Lecture[]) {
  if (!c.subject.trim() || !c.room.trim()) return 'Enter a subject and classroom.'
  if (!Number.isInteger(c.day) || c.day < 0 || c.day > 5) return 'Choose Monday through Saturday.'
  if (
    !Number.isInteger(c.start) ||
    !Number.isInteger(c.end) ||
    c.start < 0 ||
    c.end > 1439 ||
    c.start >= c.end
  )
    return 'Choose an end time after the start time.'
  const conflict = others.find(
    (x) => x.id !== c.id && x.day === c.day && x.start < c.end && c.start < x.end,
  )
  return conflict ? 'This overlaps ' + conflict.subject + ' at ' + clock(conflict.start) + '.' : ''
}
export function setMark(marks: Mark[], lecture: Lecture, date: string, value: boolean | null) {
  const rest = marks.filter((m) => !(m.id === lecture.id && m.date === date))
  return value === null ? rest : [...rest, { ...lecture, date, present: value }]
}
export function sessions(data: Data, date: Date) {
  const key = dateKey(date),
    recorded = data.marks.filter((m) => m.date === key)
  return [
    ...recorded,
    ...byDay(data.classes, weekday(date)).filter((c) => !recorded.some((m) => m.id === c.id)),
  ].sort((a, b) => a.start - b.start)
}
export function hours(minutes: number) {
  return Number((minutes / 60).toFixed(2))
}

export function stats(marks: Mark[], target = 75, byTime = false) {
  let total = 0,
    attended = 0
  for (const mark of marks) {
    const weight = byTime ? mark.end - mark.start : 1
    total += weight
    if (mark.present) attended += weight
  }
  const balance = 100 * attended - target * total
  return {
    total,
    attended,
    missed: total - attended,
    pct: total ? Math.round((100 * attended) / total) : null,
    margin: Math.floor(balance / (balance < 0 ? 100 - target : target)),
  }
}
export function period(marks: Mark[], date: Date, monthly: boolean) {
  const start = monthly ? new Date(date.getFullYear(), date.getMonth(), 1) : monday(date)
  const end = monthly ? new Date(date.getFullYear(), date.getMonth() + 1, 1) : plus(start, 7)
  const from = dateKey(start),
    until = dateKey(end)
  return marks.filter((m) => m.date >= from && m.date < until)
}
export function exportText(classes: ReadonlyArray<Omit<Lecture, 'id'>>, compact = false) {
  return JSON.stringify({ format: 'ontrack-1', classes }, null, compact ? undefined : 2)
}
export function importText(raw: string) {
  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    throw Error('Select an OnTrack JSON timetable.')
  }
  if (
    payload?.format !== 'ontrack-1' ||
    !Array.isArray(payload.classes) ||
    !payload.classes.length ||
    payload.classes.length > 250
  )
    throw Error('This timetable is empty or unsupported.')
  const result: Lecture[] = []
  for (const c of payload.classes) {
    if (
      !c ||
      ![c.subject, c.room, c.faculty].every((x) => typeof x === 'string' && x.length <= 100)
    )
      throw Error('Invalid class details.')
    const row = {
      subject: c.subject.trim(),
      room: c.room.trim(),
      faculty: c.faculty.trim(),
      day: c.day,
      start: c.start,
      end: c.end,
      id: uid(),
    }
    const error = validate(row, result)
    if (error) throw Error(error)
    result.push(row)
  }
  return result
}
export function fillMissingRoom(existing: Lecture[], incoming: Lecture) {
  if (!incoming.room.trim() || incoming.room.trim().toUpperCase() === 'TBA') return
  const index = existing.findIndex(
    (lecture) =>
      lecture.room.trim().toUpperCase() === 'TBA' &&
      lecture.subject.trim().toLowerCase() === incoming.subject.trim().toLowerCase() &&
      lecture.day === incoming.day &&
      lecture.start === incoming.start &&
      lecture.end === incoming.end,
  )
  if (index < 0) return
  const updated = [...existing]
  updated[index] = { ...existing[index], room: incoming.room }
  return updated
}

export function mergeSchedule(existing: Lecture[], incoming: Lecture[]) {
  const merged = [...existing]
  for (const c of incoming) {
    if (
      merged.some(
        (x) =>
          x.subject === c.subject &&
          x.day === c.day &&
          x.start === c.start &&
          x.end === c.end &&
          x.room === c.room &&
          x.faculty === c.faculty,
      )
    )
      continue
    const error = validate(c, merged)
    if (error) throw Error(days[c.day] + ' · ' + error)
    merged.push(c)
  }
  return merged
}
export function sample(now: Date): Data {
  const subjects = [
    ['DBMS', 'CR 604', 'A. Mehta'],
    ['CVT', 'CR 602', 'S. Shah'],
    ['MPMC', 'CR 401', 'V. Joshi'],
    ['Java', 'CL 504', 'N. Rao'],
    ['Calculus', 'CR 203', 'R. Patel'],
    ['OS', 'CR 308', 'D. Jain'],
  ]
  const classes: Lecture[] = days.slice(0, 6).flatMap((_, day) =>
    [600, 660, 720, 840].map((start, i) => {
      const [subject, room, faculty] = subjects[(i + day - Math.min(weekday(now), 5) + 6) % 6]
      return { id: 'demo-' + day + i, day, start, end: start + 60, subject, room, faculty }
    }),
  )
  const marks: Mark[] = []
  for (let n = 0; n < 42; n++) {
    const d = plus(now, -n)
    byDay(classes, weekday(d)).forEach((c, i) => {
      if (n || c.start <= minutes(now))
        marks.push({ ...c, date: dateKey(d), present: (n * 3 + i * 2 + c.day) % 11 > 2 })
    })
  }
  return {
    ...empty,
    classes,
    marks,
    profile: { ...empty.profile, name: 'Tanay Kumar', semester: 'IX Sem' },
    events: [
      {
        title: 'Campus I/O',
        date: dateKey(plus(now, 2)),
        room: 'Mini Auditorium',
        description: 'Explore student projects and live demos at the campus developer showcase.',
      },
      {
        title: 'Design Jam',
        date: dateKey(plus(now, 5)),
        room: 'CR 401',
        description: 'Team up for an afternoon of sketching and prototyping.',
      },
      {
        title: 'Robotics Club',
        date: dateKey(plus(now, 8)),
        room: 'Robotics Lab',
        description: 'Meet the robotics team and see their latest builds.',
      },
    ],
  }
}
