import { useState } from 'react'
import { DailyAttendance } from './DailyAttendance'
import { View, ScrollView, useWindowDimensions } from 'react-native'
import {
  Plus,
  Star,
  Target,
  CalendarDays,
  Rocket,
  ChevronDown,
  MapPin,
  Map as MapIcon,
} from './icons'
import Svg, { Path, Defs, LinearGradient, Stop, Rect, G, Circle } from 'react-native-svg'
import {
  nextLecture,
  byDay,
  weekday,
  longDate,
  plus,
  dateKey,
  sessions,
  minutes,
  days,
  type CampusEvent,
} from './model'
import {
  useApp,
  Body,
  T,
  Tap,
  Button,
  IconButton,
  Sheet,
  Field,
  row,
  between,
  center,
  white,
} from './ui'
import { ClassCard } from './Schedule'
import { searchRooms, floorName } from './floors'

function Artwork({ index }: { index: number }) {
  const colors = [
    ['#FA55D0', '#FFBE48', '#39E7B6', '#6462FA'],
    ['#3841B9', '#74ECF5', '#FDFB89', '#E53ABA'],
    ['#FF5757', '#FFA555', '#66E2FD', '#3631B9'],
  ][index % 3]
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 340 156"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: 'absolute' }}
    >
      <Defs>
        <LinearGradient id={'rain' + index} x1="0%" y1="0%" x2="100%" y2="100%">
          {colors.map((c, i) => (
            <Stop key={i} offset={i / 3} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="340" height="156" fill={['#080A10', '#151048', '#37162F'][index % 3]} />
      {Array.from({ length: 22 }, (_, i) => (
        <G key={i}>
          <Path
            d={'M' + (i * 24 - 140) + ' 0l262 156 M' + (i * 24 - 40) + ' 0l-262 156'}
            stroke="#ffffff"
            strokeOpacity=".065"
            strokeWidth=".6"
          />
        </G>
      ))}
      {[
        [44, 33],
        [295, 127],
      ].map(([x, y], a) => (
        <G key={x} transform={'translate(' + x + ' ' + y + ') rotate(' + (a ? 25 : -25) + ')'}>
          {Array.from({ length: 14 }, (_, i) => (
            <Rect
              key={i}
              x={-29 + i * 2.8}
              y={-18 + Math.sin(i * 0.45) * 7}
              width={21}
              height={40}
              rx={a ? 10 : 4}
              transform={'rotate(' + (i * 6 - 35) + ')'}
              fill={'url(#rain' + index + ')'}
              stroke="#ffffff"
              strokeOpacity=".45"
              strokeWidth=".65"
            />
          ))}
        </G>
      ))}
      <Circle cx="293" cy="31" r="3" fill="#fff" opacity=".65" />
    </Svg>
  )
}
function Events() {
  const { p, data, now, update, go, demo } = useApp(),
    { width } = useWindowDimensions()
  const [selected, select] = useState<CampusEvent>()
  const upcoming = data.events
    .filter((e) => e.date >= dateKey(now))
    .sort((a, b) => a.date.localeCompare(b.date))
  const examples: CampusEvent[] = [
    {
      title: 'Campus I/O',
      date: dateKey(plus(now, 2)),
      room: 'Mini Auditorium',
      description: 'A student developer showcase with project demos.',
    },
    {
      title: 'Design Jam',
      date: dateKey(plus(now, 5)),
      room: 'CR 401',
      description: 'An afternoon of sketching and prototyping.',
    },
  ]
  const list = upcoming.length ? upcoming : examples
  const card = Math.min(width, 510) - 66
  return (
    <View style={{ gap: 11 }}>
      <T size={21}>Upcoming Events</T>
      <ScrollView
        horizontal
        snapToInterval={card + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        style={{ marginRight: -21 }}
        contentContainerStyle={{ gap: 12, paddingRight: 21 }}
      >
        {list.map((e, i) => (
          <Tap
            key={i}
            label={e.title}
            onPress={() => select(e)}
            style={{ width: card, borderRadius: 21, overflow: 'hidden' }}
          >
            <View style={{ ...center, height: card * 0.46 }}>
              <Artwork index={i} />
              <T
                color={white}
                style={{ textAlign: 'center', maxWidth: '80%' }}
                font="artwork"
                size={e.title.length > 14 ? 19 : 25}
                lines={2}
              >
                {e.title}
              </T>
              <T size={12} color="#D1D3DE" style={{ marginTop: 6 }}>
                {!upcoming.length || demo
                  ? 'Sample event'
                  : longDate(new Date(e.date + 'T12:00:00'))}
              </T>
            </View>
          </Tap>
        ))}
      </ScrollView>
      {selected && (
        <Sheet title={selected.title} close={() => select(undefined)}>
          {(!upcoming.length || demo) && <T color={p.accent}>Sample event</T>}
          <T>
            {longDate(new Date(selected.date + 'T12:00:00'))} · {selected.room}
          </T>
          {!!selected.description && <T color={p.sub}>{selected.description}</T>}
          <Button
            text="Find room"
            onPress={() => {
              go('map', { room: selected.room })
              select(undefined)
            }}
          />
          {!!upcoming.length && (
            <Button
              muted
              text="Remove event"
              onPress={() => {
                update({ events: data.events.filter((e) => e !== selected) })
                select(undefined)
              }}
            />
          )}
        </Sheet>
      )}
    </View>
  )
}
function EmptyHome() {
  const { p, go } = useApp()
  const hints = [
    {
      icon: Star,
      color: '#FF504A',
      text: 'Add your first class to start!',
      action: () => go('editor'),
    },
    {
      icon: Target,
      color: '#4285FF',
      text: 'Plan your lectures, stay sharp!',
      action: () => go('schedule'),
    },
    {
      icon: CalendarDays,
      color: '#FFBD18',
      text: 'Find your classroom on campus!',
      action: () => go('map'),
    },
    {
      icon: Rocket,
      color: '#4BC16A',
      text: 'Track attendance, stay ahead!',
      action: () => go('attendance'),
    },
  ]
  return (
    <View style={{ gap: 10 }}>
      <T size={25} font="bold" style={{ lineHeight: 31, marginBottom: 4 }}>
        Your timetable is empty. Let’s get started!
      </T>
      {hints.map(({ icon: Icon, color, text, action }) => (
        <Tap
          key={text}
          onPress={action}
          style={{ ...row, gap: 12, backgroundColor: p.card, borderRadius: 28, padding: 8 }}
        >
          <View
            style={{
              ...center,
              backgroundColor: color + '22',
              height: 35,
              width: 35,
              borderRadius: 30,
            }}
          >
            <Icon size={20} color={color} />
          </View>
          <T size={16} style={{ flex: 1 }}>
            {text}
          </T>
        </Tap>
      ))}
      <Tap
        onPress={() => go('editor')}
        style={{
          ...row,
          ...center,
          gap: 10,
          backgroundColor: p.ink,
          borderRadius: 32,
          paddingVertical: 15,
          marginTop: 6,
        }}
      >
        <Plus color={p.bg} size={22} />
        <T size={17} color={p.bg} font="bold">
          Add your first class
        </T>
      </Tap>
    </View>
  )
}
export function Home({ showAttendance }: { showAttendance: (date: Date) => void }) {
  const { data, now, p, go, demo, toggleDemo, notify } = useApp()
  const [query, search] = useState(''),
    [filter, change] = useState('All'),
    [open, set] = useState(false)
  const [marking, setMarking] = useState(false)
  const q = query.trim().toLowerCase()
  const next = nextLecture(data.classes, now),
    today = byDay(data.classes, weekday(now))
  const matches = data.classes.filter((c) =>
    [c.faculty, c.room, c.subject].join(' ').toLowerCase().includes(q),
  )
  const found = searchRooms(q).slice(0, 9)
  const current = next?.offset === 0 && next.lecture.start <= minutes(now)
  const list = today.filter((c) =>
    filter === 'All'
      ? c.id !== next?.lecture.id
      : filter === 'Remaining'
        ? c.start > minutes(now)
        : c.end <= minutes(now),
  )
  return (
    <Body>
      <View style={{ ...row, gap: 9 }}>
        <View style={{ flex: 1 }}>
          <Field
            placeholder="Search"
            value={query}
            onChangeText={search}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
        <IconButton label="Floor plans" onPress={() => go('map')} bg={p.field} size={48}>
          <MapIcon color={p.ink} size={21} />
        </IconButton>
      </View>
      {q ? (
        <View style={{ gap: 10 }}>
          <View style={between}>
            <T size={19}>Search results</T>
            <Tap onPress={() => search('')}>
              <T color={p.accent}>Clear</T>
            </Tap>
          </View>
          {matches.map((c) => (
            <Tap
              key={c.id}
              onPress={() => go('map', { room: c.room })}
              style={{ backgroundColor: p.card, borderRadius: 18, padding: 15, gap: 4 }}
            >
              <T>
                {c.subject} · {c.room}
              </T>
              <T color={p.sub}>
                {days[c.day]} · {c.faculty}
              </T>
            </Tap>
          ))}
          {found.map((r) => (
            <Tap
              onPress={() => go('map', { room: r.name, level: r.i })}
              key={r.i + r.name}
              style={{ ...row, gap: 10, padding: 14, borderRadius: 18, backgroundColor: p.card }}
            >
              <MapPin color={p.accent} size={19} />
              <T style={{ flex: 1 }}>{r.name}</T>
              <T color={p.sub} size={13}>
                {floorName(r.i)}
              </T>
            </Tap>
          ))}
          {!matches.length && !found.length && <T color={p.sub}>No classes or rooms found.</T>}
        </View>
      ) : (
        <>
          {sessions(data, now).length > 0 && (
            <Button muted text="Mark today’s attendance" onPress={() => setMarking(true)} />
          )}
          {!next ? (
            <EmptyHome />
          ) : (
            <>
              <View style={{ gap: 10 }}>
                <T size={17}>
                  {current ? 'Current Lecture' : 'Next Lecture'}
                  {next.offset ? ' · ' + longDate(next.date) : ''}
                </T>
                <ClassCard
                  lecture={next.lecture}
                  large
                  onPress={() => go('map', { room: next.lecture.room })}
                />
              </View>
              <View style={{ gap: 10 }}>
                <View style={{ ...row, gap: 10 }}>
                  <T size={17} style={{ flex: 1, minWidth: 0 }}>
                    Scheduled for the day
                  </T>
                  <Tap
                    label="Filter scheduled classes"
                    onPress={() => set(true)}
                    style={{
                      ...row,
                      width: 118,
                      flexShrink: 0,
                      justifyContent: 'space-between',
                      gap: 4,
                      backgroundColor: p.field,
                      borderRadius: 24,
                      paddingVertical: 8,
                      paddingHorizontal: 13,
                    }}
                  >
                    <T size={14} lines={1}>
                      {filter === 'All' ? 'Filter' : filter}
                    </T>
                    <ChevronDown color={p.ink} size={16} />
                  </Tap>
                </View>
                {list.map((c) => (
                  <ClassCard key={c.id} lecture={c} onPress={() => go('map', { room: c.room })} />
                ))}
                {!list.length && <T color={p.sub}>No other classes to show.</T>}
              </View>
            </>
          )}
          <Events />
          {!demo && !data.classes.length && (
            <Tap style={{ ...center, padding: 4, marginTop: -9 }} onPress={toggleDemo}>
              <T color={p.accent}>Try a sample timetable</T>
            </Tap>
          )}
        </>
      )}
      {marking && (
        <DailyAttendance
          close={() => setMarking(false)}
          saved={(date) => {
            setMarking(false)
            showAttendance(date)
            notify('Attendance saved')
          }}
        />
      )}
      {open && (
        <Sheet title="Scheduled for the day" close={() => set(false)}>
          {['All', 'Remaining', 'Finished'].map((f) => (
            <Button
              muted={filter !== f}
              key={f}
              text={f}
              onPress={() => {
                change(f)
                set(false)
              }}
            />
          ))}
        </Sheet>
      )}
    </Body>
  )
}
