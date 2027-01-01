import { useMemo, useRef, useState } from 'react'
import { Text, Share, Platform, View, useWindowDimensions } from 'react-native'
import { QrCamera } from './QrCamera'
import qrcode from 'qrcode-generator'
import Svg, { Path } from 'react-native-svg'
import { exportText } from './model'
import { shareSchedule } from './files'
import { createTimetableCodes, TimetableQrReader } from './timetableQr'
import { Button, Sheet, T, row, useApp } from './ui'

function QrImage({ value }: { value: string }) {
  const { width } = useWindowDimensions()
  const size = Math.min(336, width - 44)
  const matrix = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value, 'Byte')
    qr.make()
    const count = qr.getModuleCount()
    const commands = []
    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        if (qr.isDark(y, x)) commands.push('M' + x + ' ' + y + 'h1v1h-1z')
      }
    }
    return { count, path: commands.join('') }
  }, [value])
  return (
    <View
      accessible
      accessibilityLabel="Timetable QR code"
      style={{ alignSelf: 'center', backgroundColor: '#fff' }}
    >
      <Svg width={size} height={size} viewBox={`-4 -4 ${matrix.count + 8} ${matrix.count + 8}`}>
        <Path d={matrix.path} fill="#000" />
      </Svg>
    </View>
  )
}

export function TimetableExport({ close }: { close: () => void }) {
  const { data, p } = useApp()
  const [codes, setCodes] = useState<string[]>()
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const shareCode = codes?.join('\n') ?? ''
  async function share() {
    try {
      if (Platform.OS === 'web') await navigator.clipboard.writeText(shareCode)
      else await Share.share({ message: shareCode })
      setError(Platform.OS === 'web' ? 'Code copied.' : '')
    } catch {
      setError('Select the text above and copy it manually.')
    }
  }
  function showQr() {
    try {
      setError('')
      const timetable = data.classes.map(({ subject, room, faculty, day, start, end }) => ({
        subject,
        room,
        faculty,
        day,
        start,
        end,
      }))
      setCodes(createTimetableCodes(exportText(timetable, true)))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not create a timetable QR code.')
    }
  }

  return (
    <Sheet title={codes ? 'QR + code' : 'Export timetable'} close={close}>
      {codes ? (
        <>
          <T color={p.sub}>On the other phone, open Import → Scan QR or Enter code.</T>
          <QrImage value={codes[index]} />
          {codes.length > 1 && (
            <>
              <T>
                Code {index + 1} of {codes.length} · Scan every code
              </T>
              <View style={{ ...row, gap: 10 }}>
                <Button
                  muted
                  text="Previous"
                  disabled={index === 0}
                  onPress={() => setIndex(index - 1)}
                  style={{ flex: 1 }}
                />
                <Button
                  text="Next code"
                  disabled={index === codes.length - 1}
                  onPress={() => setIndex(index + 1)}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          )}
          <T font="bold">Timetable code</T>
          <T color={p.sub}>
            This code includes the whole timetable. Copy or share it in one message.
          </T>
          <View style={{ backgroundColor: p.field, padding: 12, borderRadius: 14 }}>
            <Text selectable style={{ color: p.ink, fontSize: 13, userSelect: 'text' }}>
              {shareCode}
            </Text>
          </View>
          <Button text={Platform.OS === 'web' ? 'Copy code' : 'Share code'} onPress={share} />
          {!!error && <T color={p.sub}>{error}</T>}
        </>
      ) : (
        <>
          <Button
            text="Export as JSON"
            onPress={() => {
              setError('')
              void shareSchedule(data.classes).catch((error) =>
                setError(
                  error instanceof Error ? error.message : 'Could not export the timetable.',
                ),
              )
            }}
          />
          <Button muted text="Show QR + code" onPress={showQr} />
          {!!error && <T color={p.red}>{error}</T>}
        </>
      )}
    </Sheet>
  )
}

export function ScanTimetableQr({
  accept,
  back,
}: {
  accept: (text: string) => void
  back: () => void
}) {
  const { p } = useApp()
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const reader = useRef(new TimetableQrReader())
  const last = useRef('')
  const complete = useRef(false)
  function scan(value: string) {
    if (complete.current || value === last.current) return
    last.current = value
    try {
      const result = reader.current.add(value)
      setError('')
      if (result.text !== undefined) {
        complete.current = true
        setProgress('')
        accept(result.text)
      } else {
        setProgress(
          `Scanned ${result.received} of ${result.total}. Ask the other person to show the next code.`,
        )
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not read this QR code.')
    }
  }
  return (
    <>
      <T color={p.sub}>Point your camera at the timetable QR code on the other phone.</T>
      <QrCamera onCode={scan} onError={setError} />
      {!!progress && <T>{progress}</T>}
      {(progress || error) && (
        <Button
          muted
          text="Restart scan"
          onPress={() => {
            reader.current = new TimetableQrReader()
            last.current = ''
            setProgress('')
            setError('')
          }}
        />
      )}
      {!!error && <T color={p.red}>{error}</T>}
      <Button muted text="Back to import" onPress={back} />
    </>
  )
}
