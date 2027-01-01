import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { readShareCode } from './timetableQr'
import { Field, Button, Sheet, T, Tap, row, useApp } from './ui'
import { clock, days, fillMissingRoom, importText, mergeSchedule, type Lecture } from './model'
import { readPdfSchedule, readSchedule, type PdfImport } from './files'
import { ScanTimetableQr } from './TimetableQrView'

export function TimetableImport({ close }: { close: () => void }) {
  const { data, update, p, notify } = useApp()
  const [pdf, setPdf] = useState<PdfImport>()
  const [json, setJson] = useState<Lecture[]>()
  const [code, setCode] = useState<string>()
  const [scanning, setScanning] = useState(false)
  const [fromQr, setFromQr] = useState(false)
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set())
  const [batch, setBatch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  function reviewFile(lectures: Lecture[]) {
    const merged = mergeSchedule(data.classes, lectures)
    if (merged.length === data.classes.length)
      throw Error('These classes are already in your timetable.')
    setJson(lectures)
  }

  async function open(format: 'pdf' | 'json') {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    try {
      if (format === 'pdf') {
        const result = await readPdfSchedule(controller.signal, () => setBusy(true))
        if (result && !controller.signal.aborted) setPdf(result)
      } else {
        const result = await readSchedule()
        if (!result || controller.signal.aborted) return
        reviewFile(result)
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Could not open this timetable.')
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  const batches = [...new Set(pdf?.classes.flatMap((lecture) => lecture.batches))].sort()
  const batchRequired = batches.length > 0 && !batch
  const needsBatchCount = pdf?.classes.filter((lecture) => lecture.needsBatch).length ?? 0
  let merged = data.classes
  let updatedRooms = 0
  const rows = pdf?.classes
    .filter((lecture) => !lecture.batches.length || lecture.batches.includes(batch))
    .map(({ batches: _batches, needsBatch, ...lecture }) => {
      if (needsBatch ? !confirmed.has(lecture.id) : excluded.has(lecture.id))
        return { lecture, needsBatch, status: '', included: false }
      const filled = fillMissingRoom(merged, lecture)
      if (filled) {
        merged = filled
        updatedRooms++
        return { lecture, needsBatch, status: '', included: true }
      }
      try {
        const next = mergeSchedule(merged, [lecture])
        if (next.length === merged.length)
          return {
            lecture,
            needsBatch,
            status: 'Already included',
            included: false,
          }
        merged = next
        return { lecture, needsBatch, status: '', included: true }
      } catch (error) {
        return {
          lecture,
          needsBatch,
          status: error instanceof Error ? error.message : 'Conflicting class',
          included: false,
        }
      }
    })
  const count = merged.length - data.classes.length
  function save() {
    try {
      const classes = json ? mergeSchedule(data.classes, json) : merged
      if (classes.length === data.classes.length && !updatedRooms) return
      update({ classes })
      close()
      notify('Timetable imported')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the timetable.')
    }
  }
  function toggle(id: string, needsBatch?: boolean) {
    const set = needsBatch ? setConfirmed : setExcluded
    set((old) => {
      const next = new Set(old)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Sheet
      title={
        scanning
          ? 'Scan QR'
          : code !== undefined
            ? 'Enter code'
            : fromQr
              ? 'Review shared timetable'
              : pdf
                ? 'Review detected classes'
                : 'Import timetable'
      }
      close={() => {
        pending.current?.abort()
        close()
      }}
    >
      {scanning ? (
        <ScanTimetableQr
          back={() => setScanning(false)}
          accept={(text) => {
            setScanning(false)
            try {
              reviewFile(importText(text))
              setFromQr(true)
            } catch (error) {
              setError(
                error instanceof Error ? error.message : 'Could not open the shared timetable.',
              )
            }
          }}
        />
      ) : code !== undefined ? (
        <>
          <Field
            label="Timetable code"
            placeholder="Paste the full code"
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            value={code}
            maxLength={94000}
            onChangeText={setCode}
            style={{ height: 130, textAlignVertical: 'top' }}
          />
          <Button
            text="Review timetable"
            disabled={!code.trim()}
            onPress={() => {
              try {
                reviewFile(importText(readShareCode(code)))
                setFromQr(true)
                setCode(undefined)
                setError('')
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not read code.')
              }
            }}
          />
          <Button
            muted
            text="Back to import"
            onPress={() => {
              setCode(undefined)
              setError('')
            }}
          />
        </>
      ) : busy ? (
        <View style={{ ...row, gap: 12, paddingVertical: 12 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={p.accent} />
          <T>Reading your PDF</T>
        </View>
      ) : pdf && rows ? (
        <>
          {batches.length > 0 && (
            <View style={{ gap: 10 }}>
              <T font="bold">Which batch are you in?</T>
              <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
                {batches.map((label) => (
                  <Tap
                    key={label}
                    selected={batch === label}
                    onPress={() => {
                      setBatch(label)
                      setExcluded(new Set())
                      setConfirmed(new Set())
                    }}
                    style={{
                      borderRadius: 20,
                      paddingVertical: 9,
                      paddingHorizontal: 16,
                      backgroundColor: batch === label ? p.blue : p.field,
                    }}
                  >
                    <T color={batch === label ? '#FFF' : p.ink}>{label}</T>
                  </Tap>
                ))}
              </View>
            </View>
          )}
          <T color={p.sub}>Compare these classes with your PDF. Tap a row to leave it out.</T>
          {!!pdf?.unreadablePages && (
            <T color={p.red}>{pdf.unreadablePages} page(s) contained no recognizable classes.</T>
          )}
          {needsBatchCount > 0 && (
            <T color={p.sub}>
              Check any class marked “Batch unclear” against your PDF, then tap it to include it.
            </T>
          )}
          {pdf.unresolved > needsBatchCount && (
            <T color={p.red}>
              Some room or batch details could not be matched to a class. Check your PDF for missing
              classes.
            </T>
          )}
          {!!pdf.unreadableTimes && (
            <T color={p.red}>
              Some time slots could not be read. Check your PDF for missing classes.
            </T>
          )}
          <Button
            text={
              updatedRooms
                ? count
                  ? 'Import classes and update rooms'
                  : 'Update ' + updatedRooms + (updatedRooms === 1 ? ' room' : ' rooms')
                : 'Import ' + count + (count === 1 ? ' class' : ' classes')
            }
            disabled={(!count && !updatedRooms) || batchRequired}
            onPress={save}
          />
          {rows.map(({ lecture, needsBatch, status, included }) => (
            <Tap
              key={lecture.id}
              selected={included}
              onPress={() => toggle(lecture.id, needsBatch)}
              disabled={needsBatch ? batchRequired : !!status}
              style={{
                ...row,
                gap: 12,
                padding: 14,
                borderRadius: 18,
                backgroundColor: p.card,
              }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: p.sub,
                  backgroundColor: included ? p.blue : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {included && (
                  <T color="#FFF" size={13}>
                    ✓
                  </T>
                )}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <T font="bold">{lecture.subject}</T>
                <T color={p.sub} size={13}>
                  {days[lecture.day]} · {clock(lecture.start)} – {clock(lecture.end)}
                </T>
                <T color={p.sub} size={13}>
                  {lecture.room === 'TBA' ? 'Room not detected' : lecture.room}
                  {lecture.faculty ? ' · ' + lecture.faculty : ''}
                </T>
                {needsBatch && (
                  <T color={included ? p.green : p.accent} size={13}>
                    {included ? (batch ? 'Confirmed for ' + batch : 'Included') : 'Batch unclear'}
                  </T>
                )}
                {!!status && (
                  <T color={p.red} size={13}>
                    {status}
                  </T>
                )}
              </View>
            </Tap>
          ))}
        </>
      ) : json ? (
        <>
          <T>
            {fromQr
              ? 'Add these classes to your timetable?'
              : 'Add the classes from your OnTrack file?'}
          </T>
          <Button text="Import classes" onPress={save} />
          {fromQr &&
            json.map((lecture) => (
              <View
                key={lecture.id}
                style={{ gap: 4, padding: 13, borderRadius: 16, backgroundColor: p.card }}
              >
                <T font="bold">{lecture.subject}</T>
                <T size={13} color={p.sub}>
                  {days[lecture.day]} · {clock(lecture.start)} – {clock(lecture.end)} ·{' '}
                  {lecture.room}
                </T>
              </View>
            ))}
        </>
      ) : (
        <>
          <T color={p.sub}>Choose a PDF, then review the detected classes before saving.</T>
          <Button text="Choose a PDF" onPress={() => open('pdf')} />
          <Button
            muted
            text="Scan QR"
            onPress={() => {
              if (pending.current) return
              setError('')
              setScanning(true)
            }}
          />
          <Button
            muted
            text="Enter code"
            onPress={() => {
              setError('')
              setCode('')
            }}
          />
          <Button muted text="Choose an OnTrack JSON file" onPress={() => open('json')} />
        </>
      )}
      {!!error && <T color={p.red}>{error}</T>}
    </Sheet>
  )
}
