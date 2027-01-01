import { useRef, useState } from 'react'
import { View, Animated } from 'react-native'
import {
  Download,
  Upload,
  EllipsisVertical,
  Plus,
  ArrowRight,
  Pencil,
  Trash2,
  MapPin,
  ChevronUp,
  ChevronDown,
} from './icons'
import { days, clock, pad, weekday, byDay, validate, uid, type Lecture } from './model'
import {
  useApp,
  Body,
  Field,
  DayStrip,
  T,
  Tap,
  Button,
  IconButton,
  Sheet,
  PageTitle,
  between,
  row,
  center,
  white,
  native,
} from './ui'
import { TimetableExport } from './TimetableQrView'
import { TimetableImport } from './TimetableImport'

export function ClassCard({
  lecture: c,
  large = false,
  menu,
  onPress,
}: {
  lecture: Lecture
  large?: boolean
  menu?: () => void
  onPress: () => void
}) {
  const { p } = useApp()
  return (
    <View style={{ ...row, backgroundColor: p.card, borderRadius: 24 }}>
      <Tap
        onPress={onPress}
        label={c.room + ' ' + c.subject + ' ' + clock(c.start) + ' map'}
        style={{
          ...between,
          flex: 1,
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: large ? 25 : 13,
          borderRadius: 24,
          backgroundColor: p.card,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <T lines={1} font="bold" size={large ? 29 : 20}>
            {c.room}
          </T>
          <T lines={1} size={large ? 22 : 16}>
            {c.subject}
          </T>
          {!!c.faculty && (
            <T lines={1} size={large ? 15 : 13} color={p.sub}>
              {c.faculty}
            </T>
          )}
        </View>
        <View style={{ alignItems: 'center', gap: 1, minWidth: large ? 92 : 72 }}>
          <T font="bold" size={large ? 19 : 14}>
            {clock(c.start)}
          </T>
          <T color={p.sub} size={large ? 13 : 11}>
            to
          </T>
          <T font="bold" size={large ? 19 : 14}>
            {clock(c.end)}
          </T>
        </View>
      </Tap>
      {menu && (
        <Tap
          label={c.subject + ' options'}
          onPress={menu}
          style={{
            ...center,
            marginRight: 12,
            width: 44,
            height: 56,
            backgroundColor: p.field,
            borderRadius: 14,
          }}
        >
          <EllipsisVertical color={p.ink} size={21} />
        </Tap>
      )}
    </View>
  )
}

export function Schedule({ day, setDay }: { day: number; setDay: (n: number) => void }) {
  const { p, data, go, update, notify } = useApp(),
    list = byDay(data.classes, day)
  const [item, setItem] = useState<Lecture>(),
    [remove, setRemove] = useState(false),
    [importing, setImporting] = useState(false),
    [exporting, setExporting] = useState(false)
  function close() {
    setItem(undefined)
    setRemove(false)
  }
  const add = () => go('editor', { day })
  return (
    <View style={{ flex: 1 }}>
      <Body bottom={98}>
        <DayStrip value={day} select={setDay} />
        <View style={{ ...row, gap: 14 }}>
          <Button
            text="Import"
            style={{ flex: 1 }}
            icon={<Download color={white} size={21} />}
            onPress={() => setImporting(true)}
          />
          <Button
            disabled={!data.classes.length}
            text="Export"
            style={{ flex: 1 }}
            icon={<Upload color={white} size={21} />}
            onPress={() => setExporting(true)}
          />
        </View>
        <T size={22}>Weekly classes</T>
        <View style={{ gap: 10 }}>
          {list.length ? (
            list.map((c) => (
              <ClassCard
                key={c.id}
                lecture={c}
                menu={() => setItem(c)}
                onPress={() => go('map', { room: c.room })}
              />
            ))
          ) : (
            <View style={{ padding: 24, borderRadius: 24, backgroundColor: p.card, gap: 10 }}>
              <T size={18} font="bold" style={{ textAlign: 'center' }}>
                No classes on {days[day]}
              </T>
              <T style={{ textAlign: 'center', lineHeight: 23 }} color={p.sub}>
                Tap + to add a weekly class or import a PDF or OnTrack timetable file.
              </T>
            </View>
          )}
        </View>
      </Body>
      <View style={{ position: 'absolute', right: 22, bottom: 20 }}>
        <IconButton size={54} bg={p.ink} label="Add class" onPress={add}>
          <Plus color={p.bg} size={29} />
        </IconButton>
      </View>
      {item && (
        <Sheet title={remove ? 'Remove weekly class?' : item.subject} close={close}>
          <T color={p.sub}>
            {days[item.day]} · {clock(item.start)} – {clock(item.end)} · {item.room}
          </T>
          {remove ? (
            <>
              <T>Past attendance will stay in your report.</T>
              <Button
                text="Remove class"
                style={{ backgroundColor: '#B53442' }}
                onPress={() => {
                  update({ classes: data.classes.filter((c) => c.id !== item.id) })
                  close()
                  notify('Class removed')
                }}
              />
              <Button muted text="Cancel" onPress={close} />
            </>
          ) : (
            <>
              <Button
                icon={<Pencil color={white} size={19} />}
                text="Edit class"
                onPress={() => {
                  close()
                  go('editor', { lecture: item })
                }}
              />
              <Button
                muted
                icon={<MapPin color={p.ink} size={19} />}
                text="Find classroom"
                onPress={() => {
                  close()
                  go('map', { room: item.room })
                }}
              />
              <Button
                muted
                icon={<Trash2 color={p.red} size={19} />}
                text="Remove class"
                onPress={() => setRemove(true)}
              />
            </>
          )}
        </Sheet>
      )}
      {importing && <TimetableImport close={() => setImporting(false)} />}
      {exporting && <TimetableExport close={() => setExporting(false)} />}
    </View>
  )
}
function TimePicker({
  time,
  save,
  close,
}: {
  time: number
  save: (v: number) => void
  close: () => void
}) {
  const { p } = useApp(),
    [value, set] = useState(time)
  const hour = Math.floor(value / 60),
    minute = value % 60
  function step(name: string, label: string, change: (n: number) => void) {
    return (
      <View style={{ ...center, gap: 8 }}>
        <IconButton bg={p.field} label={'Increase ' + name} onPress={() => change(1)}>
          <ChevronUp color={p.ink} />
        </IconButton>
        <T size={30} font="bold">
          {label}
        </T>
        <IconButton bg={p.field} label={'Decrease ' + name} onPress={() => change(-1)}>
          <ChevronDown color={p.ink} />
        </IconButton>
      </View>
    )
  }
  return (
    <Sheet title="Choose time" close={close}>
      <View style={{ ...row, justifyContent: 'space-evenly' }}>
        {step('hour', pad(hour % 12 || 12), (n) => set(((hour + n + 24) % 24) * 60 + minute))}
        <T size={26}>:</T>
        {step('minute', pad(minute), (n) => set(hour * 60 + ((minute + n + 60) % 60)))}
        <Tap
          onPress={() => set((value + 720) % 1440)}
          style={{ padding: 15, backgroundColor: p.blue, borderRadius: 18 }}
        >
          <T color={white} font="bold">
            {hour >= 12 ? 'PM' : 'AM'}
          </T>
        </Tap>
      </View>
      <View style={{ ...row, gap: 6 }}>
        {[0, 15, 30, 45].map((m) => (
          <Tap
            key={m}
            onPress={() => set(hour * 60 + m)}
            style={{
              ...center,
              flex: 1,
              paddingVertical: 12,
              backgroundColor: p.field,
              borderRadius: 14,
            }}
          >
            <T>:{pad(m)}</T>
          </Tap>
        ))}
      </View>
      <Button text={'Set ' + clock(value)} onPress={() => save(value)} />
    </Sheet>
  )
}
function SlideSave({ save }: { save: () => void }) {
  const { p, reduced } = useApp(),
    x = useRef(new Animated.Value(0)).current,
    [max, setMax] = useState(265)
  const reset = () =>
    Animated.spring(x, { toValue: 0, bounciness: 3, speed: 28, useNativeDriver: native }).start()
  const origin = useRef(0)
  const begin = (pageX: number) => {
    x.stopAnimation()
    origin.current = pageX
  }
  const move = (pageX: number) => x.setValue(Math.min(max, Math.max(0, pageX - origin.current)))
  function finish(pageX: number) {
    const distance = pageX - origin.current
    if (distance > max * 0.76 || Math.abs(distance) < 6)
      Animated.timing(x, {
        toValue: max,
        duration: reduced ? 0 : distance > 6 ? 85 : 210,
        useNativeDriver: native,
      }).start(({ finished }) => {
        if (finished) {
          save()
          reset()
        }
      })
    else reset()
  }
  const knob = (
    <View style={{ ...center, backgroundColor: p.bright, width: 50, height: 50, borderRadius: 25 }}>
      <ArrowRight color={white} />
    </View>
  )
  return (
    <View
      onLayout={(e) => setMax(e.nativeEvent.layout.width - 64)}
      style={{ ...center, backgroundColor: p.field, borderRadius: 36, height: 64 }}
    >
      <T>Slide to save</T>
      <Animated.View style={{ position: 'absolute', left: 7, transform: [{ translateX: x }] }}>
        {native ? (
          <View
            accessible
            accessibilityLabel="Save class"
            accessibilityRole="button"
            onAccessibilityTap={save}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => begin(e.nativeEvent.pageX)}
            onResponderMove={(e) => move(e.nativeEvent.pageX)}
            onResponderRelease={(e) => finish(e.nativeEvent.pageX)}
            onResponderTerminationRequest={() => false}
            onResponderTerminate={reset}
          >
            {knob}
          </View>
        ) : (
          <button
            type="button"
            aria-label="Save class"
            style={{
              padding: 0,
              border: 0,
              background: 'transparent',
              borderRadius: 30,
              cursor: 'grab',
              touchAction: 'none',
              userSelect: 'none',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              begin(e.pageX)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.pageX)
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) finish(e.pageX)
            }}
            onPointerCancel={reset}
            onClick={(e) => {
              if (!e.detail) save()
            }}
          >
            {knob}
          </button>
        )}
      </Animated.View>
    </View>
  )
}
export function Editor({
  lecture,
  day,
  onSaved,
}: {
  lecture?: Lecture
  day?: number
  onSaved: (n: number) => void
}) {
  const { p, data, now, update, notify, back } = useApp()
  const initialRoom = /^(CR|CL|CC|TR)(?:\s*-\s*|\s+|(?=\d))(.+)$/i.exec(lecture?.room ?? '')
  const [roomType, setRoomType] = useState(initialRoom?.[1].toUpperCase() ?? (lecture ? '' : 'CR'))
  const [roomTypesOpen, setRoomTypesOpen] = useState(false)
  const [draft, set] = useState<Lecture>(() =>
    lecture
      ? { ...lecture, room: initialRoom?.[2] ?? lecture.room }
      : {
          id: uid(),
          subject: '',
          room: '',
          faculty: '',
          day: day ?? Math.min(5, weekday(now)),
          start: 540,
          end: 600,
        },
  )
  const [time, setTime] = useState<'start' | 'end'>(),
    [error, fail] = useState('')
  const patch = (changes: Partial<Lecture>) => {
    set({ ...draft, ...changes })
    fail('')
  }
  function save() {
    const room = draft.room.trim()
    const c = {
      ...draft,
      subject: draft.subject.trim(),
      room: room && roomType ? roomType + ' ' + room : room,
      faculty: draft.faculty.trim(),
    }
    const message = validate(c, data.classes)
    if (message) {
      fail(message)
      notify(message)
      return
    }
    update({ classes: [...data.classes.filter((x) => x.id !== c.id), c] })
    onSaved(c.day)
    back()
    notify(lecture ? 'Class updated' : 'Class added')
  }
  return (
    <Body>
      <PageTitle>{lecture ? 'Edit Class' : 'Add Class'}</PageTitle>
      <DayStrip value={draft.day} select={(day) => patch({ day })} />
      <Field
        label="Subject"
        placeholder="Subject name"
        value={draft.subject}
        maxLength={64}
        onChangeText={(subject) => patch({ subject })}
      />
      <View style={{ ...row, gap: 12 }}>
        {(['start', 'end'] as const).map((k) => (
          <View key={k} style={{ flex: 1, gap: 10 }}>
            <T size={17} style={{ textAlign: 'center' }}>
              {k === 'start' ? 'Start' : 'End'} Time
            </T>
            <Button muted text={clock(draft[k])} onPress={() => setTime(k)} />
          </View>
        ))}
      </View>
      <View style={{ gap: 9 }}>
        <T size={17}>Classroom</T>
        <View style={{ ...row, gap: 8 }}>
          <Tap
            label={roomTypesOpen ? 'Hide room types' : 'Choose room type, ' + (roomType || 'Other')}
            onPress={() => setRoomTypesOpen(!roomTypesOpen)}
            style={{
              ...row,
              justifyContent: 'center',
              height: 49,
              width: 78,
              gap: 4,
              borderRadius: 25,
              backgroundColor: p.field,
            }}
          >
            <T size={14}>{roomType || 'Other'}</T>
            {roomTypesOpen ? (
              <ChevronUp color={p.ink} size={14} />
            ) : (
              <ChevronDown color={p.ink} size={14} />
            )}
          </Tap>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Field
              placeholder={roomType ? 'Room number' : 'Room name or number'}
              maxLength={roomType ? 45 : 48}
              value={draft.room}
              onChangeText={(room) => patch({ room })}
              autoCapitalize="characters"
            />
          </View>
        </View>
        {roomTypesOpen && (
          <View style={{ ...row, gap: 6 }}>
            {['CR', 'CL', 'CC', 'TR', ''].map((type) => (
              <Tap
                key={type}
                selected={type === roomType}
                onPress={() => {
                  setRoomType(type)
                  setRoomTypesOpen(false)
                  fail('')
                }}
                style={{
                  ...center,
                  flex: 1,
                  minHeight: 44,
                  borderRadius: 20,
                  backgroundColor: type === roomType ? p.blue : p.field,
                }}
              >
                <T size={14} color={type === roomType ? white : p.ink}>
                  {type || 'Other'}
                </T>
              </Tap>
            ))}
          </View>
        )}
      </View>
      <Field
        label="Faculty Name"
        placeholder="Faculty name"
        maxLength={70}
        value={draft.faculty}
        onChangeText={(faculty) => patch({ faculty })}
      />
      {!!error && <T color={p.red}>{error}</T>}
      <SlideSave save={save} />
      {time && (
        <TimePicker
          time={draft[time]}
          close={() => setTime(undefined)}
          save={(n) => {
            patch(time === 'start' ? { start: n, end: Math.min(n + 60, 1439) } : { end: n })
            setTime(undefined)
          }}
        />
      )}
    </Body>
  )
}
