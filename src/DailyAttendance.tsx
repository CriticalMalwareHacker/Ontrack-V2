import { useState } from 'react'
import { View } from 'react-native'
import { clock, dateKey, longDate, minutes, sessions, setMark } from './model'
import { Button, Sheet, T, Tap, row, white, useApp } from './ui'

export function DailyAttendance({
  close,
  saved,
}: {
  close: () => void
  saved: (date: Date) => void
}) {
  const { data, now, p, update } = useApp()
  const [date] = useState(now)
  const [choices, setChoices] = useState<Record<string, boolean | null>>({})
  const key = dateKey(date)
  const classes = sessions(data, date)
  const isToday = key === dateKey(now)
  const canMark = (start: number) => !isToday || start <= minutes(now)

  function save() {
    let marks = data.marks
    for (const lecture of classes) {
      if (Object.hasOwn(choices, lecture.id) && canMark(lecture.start)) {
        marks = setMark(marks, lecture, key, choices[lecture.id])
      }
    }
    update({ marks })
    saved(date)
  }

  return (
    <Sheet title="Mark today’s attendance" close={close}>
      <T color={p.sub}>{longDate(date)}</T>
      {classes.map((lecture) => {
        const previous = data.marks.find((m) => m.id === lecture.id && m.date === key)?.present
        const status = Object.hasOwn(choices, lecture.id) ? choices[lecture.id] : previous
        return (
          <View
            key={lecture.id}
            style={{ gap: 10, backgroundColor: p.card, padding: 15, borderRadius: 18 }}
          >
            <T font="bold">{lecture.subject}</T>
            <T color={p.sub} size={13}>
              {clock(lecture.start)} · {lecture.room}
            </T>
            {canMark(lecture.start) ? (
              <View style={{ ...row, gap: 8 }}>
                {[true, false].map((present) => {
                  const selected = status === present
                  const label = present ? 'Present' : 'Absent'
                  return (
                    <Tap
                      key={label}
                      label={lecture.subject + ', ' + label}
                      selected={selected}
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        padding: 10,
                        borderRadius: 20,
                        backgroundColor: selected ? (present ? '#23773F' : '#AF3443') : p.field,
                      }}
                      onPress={() =>
                        setChoices((old) => ({ ...old, [lecture.id]: selected ? null : present }))
                      }
                    >
                      <T color={selected ? white : p.ink} size={14}>
                        {label}
                      </T>
                    </Tap>
                  )
                })}
              </View>
            ) : (
              <T color={p.sub} size={13}>
                Available when the class starts
              </T>
            )}
          </View>
        )
      })}
      <Button text="Save attendance" disabled={Object.keys(choices).length === 0} onPress={save} />
    </Sheet>
  )
}
