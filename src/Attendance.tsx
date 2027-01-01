import { useState } from 'react'
import { View } from 'react-native'
import { ChevronLeft, ChevronRight, FileText, Funnel, ChevronDown, CalendarDays } from './icons'
import {
  clock,
  days,
  dateKey,
  stats,
  hours,
  plus,
  monday,
  weekday,
  period,
  sessions,
  setMark,
  minutes,
  longDate,
  type Mark,
  type Lecture,
} from './model'
import {
  Body,
  Field,
  T,
  Tap,
  Button,
  PageTitle,
  DayStrip,
  Sheet,
  IconButton,
  useApp,
  between,
  row,
  center,
  white,
} from './ui'
function Totals({ marks }: { marks: Mark[] }) {
  const { p } = useApp(),
    s = stats(marks)
  return (
    <View
      style={{
        ...between,
        backgroundColor: p.blue,
        borderRadius: 30,
        paddingVertical: 16,
        paddingHorizontal: 17,
      }}
    >
      {['Classes: ' + s.total, 'Attended: ' + s.attended, 'Missed: ' + s.missed].map((t) => (
        <T key={t} color={white} size={14} font="bold">
          {t}
        </T>
      ))}
    </View>
  )
}
function shiftMonth(date: Date, n: number) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1, 12)
}
function Month({ date, select }: { date: Date; select: (v: Date) => void }) {
  const { p, data, now } = useApp()
  const first = shiftMonth(date, 0),
    last = plus(shiftMonth(date, 1), -1),
    start = monday(first)
  const counts = new Map<string, number>()
  data.marks.forEach((m) => {
    if (m.present) counts.set(m.date, (counts.get(m.date) ?? 0) + 1)
  })
  const shades = [
    p.dark ? '#494949' : '#CFCBD1',
    '#998FC0',
    '#8273B4',
    '#69589E',
    '#544588',
    '#403274',
  ]
  const maximum = Math.max(5, ...counts.values())
  return (
    <View style={{ backgroundColor: p.card, borderRadius: 22, padding: 13, gap: 7 }}>
      <View style={between}>
        <IconButton size={34} label="Previous month" onPress={() => select(shiftMonth(date, -1))}>
          <ChevronLeft color={p.sub} size={19} />
        </IconButton>
        <Tap onPress={() => select(now)} label="Return to today">
          <T font="bold">{date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</T>
        </Tap>
        <IconButton size={34} label="Next month" onPress={() => select(shiftMonth(date, 1))}>
          <ChevronRight color={p.sub} size={19} />
        </IconButton>
      </View>
      <View style={{ ...row, gap: 6 }}>
        <T size={11}>0</T>
        <View style={{ ...row, flex: 1, borderRadius: 4, overflow: 'hidden' }}>
          {shades.map((col) => (
            <View key={col} style={{ height: 8, flex: 1, backgroundColor: col }} />
          ))}
        </View>
        <T size={11}>{maximum}</T>
      </View>
      {Array.from({ length: Math.ceil((weekday(first) + last.getDate()) / 7) }, (_, w) => (
        <View key={w} style={{ ...row, gap: 3 }}>
          <T size={11} style={{ width: 22 }}>
            W{w + 1}
          </T>
          {days.map((day, i) => {
            const d = plus(start, w * 7 + i),
              k = dateKey(d),
              n = counts.get(k) ?? 0,
              active = k === dateKey(date),
              same = d.getMonth() === date.getMonth()
            return (
              <Tap
                key={day}
                selected={active}
                label={longDate(d) + ', ' + n + ' attended'}
                onPress={() => select(d)}
                style={{
                  ...center,
                  flex: 1,
                  height: 32,
                  borderRadius: 8,
                  borderWidth: 2,
                  borderColor: active ? p.accent : 'transparent',
                  backgroundColor: same ? shades[Math.ceil((n / maximum) * 5)] : p.field,
                }}
              >
                <T size={12} color={same && n ? white : p.sub}>
                  {same ? n || '' : ''}
                </T>
              </Tap>
            )
          })}
        </View>
      ))}
      <View style={{ ...row, gap: 3, paddingLeft: 25 }}>
        {days.map((day) => (
          <T size={11} style={{ flex: 1, textAlign: 'center' }} key={day}>
            {day}
          </T>
        ))}
      </View>
    </View>
  )
}
function CourseHours() {
  const { data, update, p } = useApp()
  const [subject, select] = useState<string>()
  const [value, setValue] = useState('')
  const subjects = [...new Set([...data.classes, ...data.marks].map((c) => c.subject))].sort()
  function save(total?: number) {
    if (!subject) return
    const courseHours = { ...data.courseHours, [subject]: total ?? 0 }
    if (!total) delete courseHours[subject]
    update({ courseHours })
    select(undefined)
  }
  if (!subjects.length) return null
  return (
    <>
      <Button muted text="Map course hours" onPress={() => select('')} />
      {subject !== undefined && (
        <Sheet title={subject || 'Course hours'} close={() => select(undefined)}>
          {subject ? (
            <>
              <Field
                label="Total course hours"
                placeholder="e.g. 45"
                keyboardType="decimal-pad"
                value={value}
                onChangeText={setValue}
                maxLength={7}
              />
              <T color={p.sub}>
                Each mark counts the scheduled duration. Attendance is present hours divided by
                marked hours across all dates.
              </T>
              <Button
                text="Save hours"
                disabled={!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0}
                onPress={() => save(Number(value))}
              />
              {typeof data.courseHours[subject] === 'number' && (
                <Button muted text="Count classes instead" onPress={() => save()} />
              )}
              <Button muted text="Back to courses" onPress={() => select('')} />
            </>
          ) : (
            <>
              <T color={p.sub}>
                Choose a subject to set its hours or change how attendance is counted.
              </T>
              {subjects.map((name) => {
                const limit = data.courseHours[name]
                return (
                  <Tap
                    key={name}
                    onPress={() => {
                      setValue(typeof limit === 'number' ? String(limit) : '')
                      select(name)
                    }}
                    style={{
                      gap: 10,
                      padding: 16,
                      borderRadius: 20,
                      backgroundColor: p.card,
                    }}
                  >
                    <View style={between}>
                      <T style={{ flex: 1 }}>{name}</T>
                      <T color={p.accent}>
                        {typeof limit === 'number' ? 'Edit hours' : 'Set hours'}
                      </T>
                    </View>
                    <Progress subject={name} />
                  </Tap>
                )
              })}
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
function Progress({ subject, compact = false }: { subject: string; compact?: boolean }) {
  const { data, p } = useApp()
  const limit = data.courseHours[subject]
  if (typeof limit !== 'number') return null
  const s = stats(
    data.marks.filter((m) => m.subject === subject),
    data.target,
    true,
  )
  return (
    <View style={{ gap: 6 }}>
      <View style={between}>
        <T font="bold">
          {hours(s.total)}/{limit} h done
        </T>
        {!compact && <T>{s.pct === null ? 'Unmarked' : s.pct + '% attendance'}</T>}
      </View>
      <View
        style={{ ...row, height: 7, borderRadius: 5, overflow: 'hidden', backgroundColor: p.field }}
      >
        <View
          style={{
            height: 7,
            backgroundColor: p.green,
            width: ((100 * s.attended) / Math.max(limit * 60, s.total) + '%') as `${number}%`,
          }}
        />
        <View
          style={{
            height: 7,
            backgroundColor: p.red,
            width: ((100 * s.missed) / Math.max(limit * 60, s.total) + '%') as `${number}%`,
          }}
        />
      </View>
      <T size={13} color={p.sub}>
        {hours(s.attended)}/{limit} h present · {hours(s.missed)}/{limit} h absent
      </T>
    </View>
  )
}
function ordinal(n: number) {
  return n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th')
}
export function Attendance({ date, select }: { date: Date; select: (v: Date) => void }) {
  const { p, now, data, go, update, notify } = useApp()
  const [filter, setFilter] = useState('All'),
    [open, setOpen] = useState(false),
    [item, choose] = useState<Lecture>()
  const key = dateKey(date),
    marks = data.marks.filter((m) => m.date === key)
  function status(c: Lecture) {
    const m = marks.find((x) => x.id === c.id)
    return !m ? 'Unmarked' : m.present ? 'Present' : 'Absent'
  }
  const list = sessions(data, date).filter((c) => filter === 'All' || status(c) === filter)
  function mark(value: boolean | null) {
    if (item) update({ marks: setMark(data.marks, item, key, value) })
    choose(undefined)
  }
  const dates = days.map((_, i) => plus(monday(date), i))
  return (
    <Body>
      <Month date={date} select={select} />
      <View style={{ ...row, gap: 8 }}>
        <T font="bold" size={39}>
          {ordinal(date.getDate())}
        </T>
        <View style={{ flex: 1 }}>
          <T size={16}>{date.toLocaleDateString('en-US', { weekday: 'long' })}</T>
          <T size={17}>{date.toLocaleDateString('en-US', { month: 'long' })}</T>
        </View>
        <IconButton
          label="Filter attendance"
          bg={filter === 'All' ? p.field : p.blue}
          onPress={() => setOpen(true)}
        >
          <Funnel color={filter === 'All' ? p.ink : white} size={21} />
        </IconButton>
        <IconButton label="Detailed report" bg={p.field} onPress={() => go('report')}>
          <FileText color={p.ink} size={21} />
        </IconButton>
      </View>
      <DayStrip dates={dates} value={weekday(date)} select={(i) => select(dates[i])} />
      <CourseHours />
      <Totals marks={marks} />
      <View style={{ gap: 9 }}>
        {!list.length && (
          <T color={p.sub}>
            {filter === 'All'
              ? 'No classes scheduled for this day.'
              : 'No ' + filter.toLowerCase() + ' classes on this day.'}
          </T>
        )}
        {list.map((c) => {
          const state = status(c),
            pct = stats(
              data.marks.filter((m) => m.subject === c.subject),
              data.target,
              typeof data.courseHours[c.subject] === 'number',
            ).pct
          return (
            <Tap
              key={c.id}
              onPress={() => {
                if (key > dateKey(now) || (key === dateKey(now) && c.start > minutes(now)))
                  return notify('You can mark attendance once the class starts.')
                choose(c)
              }}
              style={{ padding: 16, borderRadius: 22, backgroundColor: p.card, gap: 8 }}
            >
              <View style={{ ...between, gap: 8 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <T size={20} lines={1}>
                    {c.subject}
                  </T>
                  <T color={p.sub} size={14}>
                    {c.faculty || c.room}
                  </T>
                  <T size={13} color={p.sub}>
                    {clock(c.start)} to {clock(c.end)}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <View
                    style={{
                      backgroundColor:
                        state === 'Present' ? '#298644' : state === 'Absent' ? '#CB3E48' : p.blue,
                      paddingHorizontal: 12,
                      paddingVertical: 5,
                      borderRadius: 24,
                    }}
                  >
                    <T size={12} color={white}>
                      {state}
                    </T>
                  </View>
                  <T font="bold" size={25}>
                    {pct === null ? '—' : pct + '%'}
                  </T>
                </View>
              </View>
              <Progress subject={c.subject} compact />
            </Tap>
          )
        })}
      </View>
      {open && (
        <Sheet title="Show classes" close={() => setOpen(false)}>
          {['All', 'Present', 'Absent', 'Unmarked'].map((f) => (
            <Button
              key={f}
              text={f}
              muted={filter !== f}
              onPress={() => {
                setFilter(f)
                setOpen(false)
              }}
            />
          ))}
        </Sheet>
      )}
      {item && (
        <Sheet title={item.subject} close={() => choose(undefined)}>
          <T color={p.sub}>
            {longDate(date)} · {clock(item.start)} · {item.room}
          </T>
          <Button
            text="Present"
            style={{ backgroundColor: '#298644' }}
            onPress={() => mark(true)}
          />
          <Button
            text="Absent"
            style={{ backgroundColor: '#BF3745' }}
            onPress={() => mark(false)}
          />
          {status(item) !== 'Unmarked' && (
            <Button text="Clear mark" muted onPress={() => mark(null)} />
          )}
        </Sheet>
      )}
    </Body>
  )
}
export function Report({ date, select }: { date: Date; select: (v: Date) => void }) {
  const { data, p, now } = useApp(),
    [monthly, set] = useState(false)
  const marks = period(data.marks, date, monthly),
    subjects = [...new Set([...marks, ...data.classes].map((c) => c.subject))]
  const move = (n: number) => select(monthly ? shiftMonth(date, n) : plus(date, 7 * n))
  return (
    <Body>
      <PageTitle
        right={
          <View style={{ ...row, flexShrink: 0 }}>
            <Tap
              label={monthly ? 'Show weekly report' : 'Show monthly report'}
              onPress={() => set(!monthly)}
              style={{
                ...row,
                width: 90,
                flexShrink: 0,
                justifyContent: 'center',
                gap: 4,
                paddingVertical: 10,
                borderRadius: 24,
                backgroundColor: p.field,
              }}
            >
              <T size={13} lines={1}>
                {monthly ? 'Monthly' : 'Weekly'}
              </T>
              <ChevronDown color={p.ink} size={14} />
            </Tap>
            <IconButton label="Current period" onPress={() => select(now)}>
              <CalendarDays size={18} color={p.ink} />
            </IconButton>
          </View>
        }
      >
        Detailed Report
      </PageTitle>
      <View style={between}>
        <IconButton label="Previous period" onPress={() => move(-1)}>
          <ChevronLeft color={p.ink} />
        </IconButton>
        <T size={15} style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
          {monthly
            ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
            : longDate(monday(date)) + ' – ' + longDate(plus(monday(date), 6))}
        </T>
        <IconButton label="Next period" onPress={() => move(1)}>
          <ChevronRight color={p.ink} />
        </IconButton>
      </View>
      <Totals marks={marks} />
      <View style={{ gap: 8 }}>
        <View
          style={{ ...between, paddingVertical: 15, backgroundColor: p.field, borderRadius: 28 }}
        >
          {['Subject', 'Margin', 'Percentage'].map((v) => (
            <T key={v} style={{ textAlign: 'center', flex: 1 }} size={15}>
              {v}
            </T>
          ))}
        </View>
        {subjects.map((subject) => {
          const list = marks.filter((m) => m.subject === subject),
            mapped = typeof data.courseHours[subject] === 'number',
            s = stats(list, data.target, mapped)
          return (
            <View
              key={subject}
              style={{
                gap: 8,
                backgroundColor: p.card,
                borderRadius: 25,
                minHeight: 64,
                paddingVertical: 10,
              }}
            >
              <View style={between}>
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <T lines={1}>{subject}</T>
                  <T color={p.sub} size={12}>
                    {mapped ? hours(s.attended) : s.attended} of{' '}
                    {mapped ? hours(s.total) + ' h' : s.total}
                  </T>
                </View>
                <T
                  color={s.margin < 0 ? p.red : s.margin > 0 ? p.green : p.sub}
                  style={{ flex: 1, textAlign: 'center' }}
                >
                  {s.total
                    ? (s.margin > 0 ? '+' : '') + (mapped ? s.margin + ' min' : s.margin)
                    : '—'}
                </T>
                <T style={{ flex: 1, textAlign: 'center' }}>{s.pct === null ? '—' : s.pct + '%'}</T>
              </View>
              {mapped && (
                <View style={{ paddingHorizontal: 16, gap: 5 }}>
                  <T color={p.sub} size={12}>
                    All dates
                  </T>
                  <Progress subject={subject} />
                </View>
              )}
            </View>
          )
        })}
      </View>
      <T size={14} color={p.sub} style={{ lineHeight: 21 }}>
        Totals count marked classes. Margins use minutes for mapped courses and classes otherwise. A
        negative margin shows how much you need to attend to reach {data.target}%. A positive margin
        shows how many you could miss while staying at or above it.
      </T>
    </Body>
  )
}
