type Point = { x: number; y: number }
type Detection = {
  text_prediction: { text: string }
  bounding_box: { points: Point[] }
}
type GridRow = { top: number; bottom: number; lines: number[] }
export type OcrPage = { rows: GridRow[]; detections: Detection[] }
export type OcrResult = {
  classes: Array<{
    subject: string
    room: string
    faculty: string
    day: number
    start: number
    end: number
    batches: string[]
    needsBatch?: boolean
  }>
  unrecognizedPages: number
  unresolved: number
  unreadableTimes: number
}
export function extractTimetable(pages: OcrPage[]): OcrResult
