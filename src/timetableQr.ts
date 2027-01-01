import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { Base64 } from 'js-base64'

const partSize = 540
const maxParts = 160
const maxTextBytes = 130_000
const format = /^ontrack-qr-1:([a-f0-9]{8}):([1-9]\d{0,2}):([1-9]\d{0,2}):([A-Za-z0-9_-]+)$/

function fingerprint(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function createTimetableCodes(text: string) {
  const bytes = strToU8(text)
  if (bytes.length > maxTextBytes)
    throw Error('This timetable is too large for QR sharing. Export it as JSON.')
  const encoded = Base64.fromUint8Array(deflateSync(bytes), true)
  const count = Math.ceil(encoded.length / partSize)
  if (count > maxParts)
    throw Error('This timetable is too large for QR sharing. Export it as JSON.')
  const id = fingerprint(encoded)
  return Array.from({ length: count }, (_, i) =>
    ['ontrack-qr-1', id, i + 1, count, encoded.slice(i * partSize, (i + 1) * partSize)].join(':'),
  )
}

export class TimetableQrReader {
  private transfer?: { id: string; total: number; parts: Map<number, string> }

  add(code: string): { received: number; total: number; text?: string } {
    if (code.length > partSize + 40) throw Error('This QR code is too large.')
    const match = format.exec(code)
    if (!match) throw Error('Point your camera at an OnTrack timetable QR code.')
    const [, id, indexValue, totalValue, payload] = match
    const index = Number(indexValue)
    const total = Number(totalValue)
    if (
      index > total ||
      total > maxParts ||
      payload.length > partSize ||
      (index < total && payload.length !== partSize)
    )
      throw Error('This OnTrack QR code is invalid.')

    const transfer = (this.transfer ??= { id, total, parts: new Map() })
    if (transfer.id !== id || transfer.total !== total)
      throw Error('This code belongs to another timetable. Restart the scan to switch.')
    const previous = transfer.parts.get(index)
    if (previous && previous !== payload)
      throw Error('This QR part does not match the earlier scan.')
    transfer.parts.set(index, payload)

    const received = transfer.parts.size
    if (received < total) return { received, total }
    const encoded = Array.from({ length: total }, (_, i) => transfer.parts.get(i + 1)).join('')
    this.transfer = undefined
    try {
      if (fingerprint(encoded) !== id) throw Error('Invalid data')
      const bytes = inflateSync(Base64.toUint8Array(encoded), {
        out: new Uint8Array(maxTextBytes + 1),
      })
      if (bytes.length > maxTextBytes) throw Error('Invalid length')
      return { received, total, text: strFromU8(bytes) }
    } catch {
      throw Error('The timetable QR data could not be read. Scan the codes again.')
    }
  }
}

export function readShareCode(input: string) {
  const codes = input.trim().split(/\s+/)
  if (codes.length <= maxParts) {
    const reader = new TimetableQrReader()
    try {
      for (const [index, code] of codes.entries()) {
        const result = reader.add(code)
        if (result.text !== undefined) {
          if (index === codes.length - 1) return result.text
          break
        }
      }
    } catch {
      // Give paste-specific guidance instead of camera instructions.
    }
  }
  throw Error('Invalid or incomplete code. Paste the full code from one export.')
}
