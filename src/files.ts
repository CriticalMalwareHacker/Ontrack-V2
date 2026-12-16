import * as Picker from 'expo-document-picker'
import { Platform } from 'react-native'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { fetch as expoFetch } from 'expo/fetch'
import { requireOptionalNativeModule } from 'expo'
import { exportText, importText, uid, validate, type Lecture } from './model'
import { extractTimetable, type OcrPage } from '../server/timetable.mjs'

const devicePdf =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<{ readPages(uri: string): Promise<OcrPage[]> }>('OnTrackPdf')
    : null

type DetectedClass = Lecture & { batches: string[]; needsBatch?: boolean }
export type PdfImport = {
  classes: DetectedClass[]
  unreadablePages: number
  unresolved: number
  unreadableTimes: number
}

function ocrUrl() {
  const configured = process.env.EXPO_PUBLIC_OCR_API_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')
  if (Platform.OS === 'web') {
    if (document.querySelector('meta[name="ontrack-ocr-server"]')) return location.origin
    return 'http://127.0.0.1:8787'
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8787' : 'http://127.0.0.1:8787'
}

export async function readPdfSchedule(
  signal: AbortSignal,
  onUpload: () => void,
): Promise<PdfImport | undefined> {
  const result = await Picker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    base64: false,
  })
  if (result.canceled || signal.aborted) return
  const asset = result.assets[0]
  const file = asset.file ?? new File(asset.uri)
  const limit = 10 * 1024 * 1024
  if (file.size > limit) throw Error('Choose a PDF up to 10 MB.')
  onUpload()
  if (devicePdf) {
    const pages = await devicePdf.readPages(asset.uri)
    if (signal.aborted) return
    return reviewPdf(extractTimetable(pages))
  }
  const body = await file.arrayBuffer()
  if (body.byteLength > limit) throw Error('Choose a PDF up to 10 MB.')
  let response
  try {
    response = await expoFetch(ocrUrl() + '/api/timetable/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body,
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw Error('PDF reading is unavailable. Try again later.')
  }
  if (response.status === 429) throw Error('PDF reading is busy. Try again shortly.')
  if (response.status === 504) throw Error('Reading your PDF took too long. Try again.')
  if (response.status >= 500) throw Error('Could not read this PDF. Try again later.')
  const parsed = await response.json()
  if (!response.ok) throw Error(parsed.error || 'Could not import this PDF.')
  return reviewPdf(parsed)
}

function reviewPdf(parsed: Awaited<ReturnType<typeof extractTimetable>>) {
  if (!Array.isArray(parsed.classes)) throw Error('Could not read a timetable from this PDF.')
  const classes: DetectedClass[] = []
  for (const row of parsed.classes) {
    if (
      !row ||
      ![row.subject, row.room, row.faculty].every((v) => typeof v === 'string' && v.length <= 100)
    )
      continue
    const lecture: Lecture = {
      id: uid(),
      day: row.day,
      subject: row.subject,
      room: row.room,
      faculty: row.faculty,
      start: row.start,
      end: row.end,
    }
    const batches: string[] = Array.isArray(row.batches)
      ? row.batches.filter(
          (label: unknown) => typeof label === 'string' && /^[A-Z]{1,3}[1-9]\d?$/.test(label),
        )
      : []
    if (!validate(lecture, []))
      classes.push({ ...lecture, batches, needsBatch: row.needsBatch === true })
  }
  if (!classes.length) throw Error('No complete classes were found in this PDF.')
  return {
    classes,
    unreadablePages: Number(parsed.unrecognizedPages) || 0,
    unresolved: Number(parsed.unresolved) || 0,
    unreadableTimes: Number(parsed.unreadableTimes) || 0,
  }
}

export async function readSchedule() {
  const result = await Picker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  })
  if (result.canceled) return
  const asset = result.assets[0]
  if ((asset.size ?? 0) > 500000) throw Error('Choose a timetable under 500 KB.')
  const text = asset.file ? await asset.file.text() : await new File(asset.uri).text()
  return importText(text)
}
export async function shareSchedule(classes: Lecture[]) {
  const text = exportText(classes),
    name = 'OnTrack.json'
  if (Platform.OS === 'web') {
    const link = document.createElement('a')
    link.download = name
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
    return
  }
  if (!(await Sharing.isAvailableAsync())) throw Error('Sharing is unavailable on this device.')
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  file.write(text)
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' })
}
