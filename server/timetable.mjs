const weekdays =
  /^(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\.?$/i
const dayIndex = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const time = '([01]?\\d|2[0-3])\\s*[:.]\\s*([0-5]\\d)\\s*(a\\.?\\s*m\\.?|p\\.?\\s*m\\.?)?'
const rangePattern = new RegExp('^' + time + '\\s*(?:[-–—]|to)\\s*' + time + '$', 'i')

function timeRange(text) {
  const match = rangePattern.exec(text.trim())
  if (!match) return
  const [, firstHour, firstMinute, firstSuffix, lastHour, lastMinute, lastSuffix] = match
  function minutes(hour, minute, suffix) {
    const hours = Number(hour)
    if (!suffix) return hours * 60 + Number(minute)
    if (hours < 1 || hours > 12) return NaN
    return ((hours % 12) + (suffix.toLowerCase().startsWith('p') ? 12 : 0)) * 60 + Number(minute)
  }
  const start = minutes(firstHour, firstMinute, firstSuffix || lastSuffix)
  let end = minutes(lastHour, lastMinute, lastSuffix || firstSuffix)
  // A range printed as 11:30–1:30 crosses noon on a daytime schedule.
  if (!firstSuffix && !lastSuffix && start >= 10 * 60 && end < 5 * 60) end += 12 * 60
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 6 * 60)
    return
  return { start, end, explicit: Boolean(firstSuffix || lastSuffix) || Number(firstHour) >= 13 }
}

function textBoxes(detections) {
  return detections.flatMap((detection) => {
    const text = detection?.text_prediction?.text?.trim()
    const points = detection?.bounding_box?.points
    if (
      !text ||
      !Array.isArray(points) ||
      points.length !== 4 ||
      points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))
    )
      return []
    const left = Math.min(...points.map(({ x }) => x))
    const right = Math.max(...points.map(({ x }) => x))
    const top = Math.min(...points.map(({ y }) => y))
    const bottom = Math.max(...points.map(({ y }) => y))
    if (right <= left || bottom <= top) return []
    return [{ text, left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 }]
  })
}

function line(anchors, fixed, varying, tolerance) {
  let best = []
  for (const origin of anchors) {
    const group = anchors.filter((a) => Math.abs(a[fixed] - origin[fixed]) <= tolerance)
    if (group.length > best.length) best = group
  }
  return best.sort((a, b) => a[varying] - b[varying])
}

function slotBands(anchors, initial, axis) {
  if (!anchors.length) return []
  const first = anchors[0][axis]
  const fallback = Math.max(0.02, first - initial)
  return anchors.map((anchor, i) => {
    const pos = anchor[axis]
    const before =
      anchors[i - 1]?.[axis] ?? pos - (anchors[1] ? anchors[1][axis] - first : fallback)
    const after = anchors[i + 1]?.[axis] ?? pos + (pos - before)
    return { anchor, low: (before + pos) / 2, high: (after + pos) / 2 }
  })
}

const batchCode =
  /(?:\b(?:batch|group)\s*:?\s*([A-Z]{1,3})|(?:^|\s|[(,;/])([A-Z]))[\s-]*([1-9]\d?|[Il|])(?=$|[\s\]),;/])/gi
const roomCode =
  /\b(?:(?:E[.\s]+)?(?:C\s*[RL1I]|C\s*C|T\s*R)\s*[:.‐–—-]?\s*(?:LG|G)?\s*[\dOIl]{1,4}[A-Z]?\b|(?:classroom|room|lab)\s*[:#.-]?\s*[A-Z]?\d{1,4}\b)/gi

function normalizeRoom(room) {
  return room.replace(
    /^(E[.\s]+)?([CT])\s*([RL1IC])\s*[:.‐–—-]?\s*(LG|G)?\s*([\dOIl]{1,4})([A-Z]?)$/i,
    (_, wing, first, second, floor, number, suffix) =>
      (wing ? 'E ' : '') +
      first.toUpperCase() +
      second.toUpperCase().replace(/[1I]/g, 'L') +
      ' ' +
      (floor?.toUpperCase() ?? '') +
      number.replace(/O/gi, '0').replace(/[Il]/gi, '1') +
      suffix.toUpperCase(),
  )
}

function textLines(boxes) {
  const lines = []
  for (const box of [...boxes].sort((a, b) => a.y - b.y)) {
    const line = lines.at(-1)
    if (line && box.y - line[0].y < Math.max(0.003, (box.bottom - box.top) * 0.55)) line.push(box)
    else lines.push([box])
  }
  return lines.map((line) =>
    line
      .sort((a, b) => a.x - b.x)
      .map((b) => b.text)
      .join(' '),
  )
}

function headerRoom(boxes, top) {
  const rooms = new Set()
  const heading = boxes.filter((box) => box.y < top && box.y >= top - 0.1)
  for (const line of textLines(heading)) {
    for (const [room] of line.matchAll(roomCode)) {
      if (/\d/.test(room)) rooms.add(normalizeRoom(room))
    }
  }
  return rooms.size === 1 ? rooms.values().next().value : undefined
}

function readCell(boxes) {
  const values = textLines(boxes)
  const text = values.join(' ')
  if (
    !/[\p{L}\d]/u.test(text) ||
    /^(?:lunch(?: break)?|break|recess|free(?: period)?|holiday|no class|n\/a)$/i.test(text)
  )
    return
  const facultyPattern = /^((?:faculty|teacher|instructor)\s*:\s*)(.+)$/i
  // Scan noise can substitute a parenthesis or lose the closing bracket.
  const facultyCode = values
    .map((line) =>
      /[([{]\s*([A-Z]{2,5})\s*[\])}]*(?=\s|$)|\b([A-Z]{2,5})\s*[\])}]+(?=\s|$)/.exec(line),
    )
    .find(Boolean)
  const faculty =
    values.map((value) => facultyPattern.exec(value)).find(Boolean)?.[2] ??
    facultyCode?.[1] ??
    facultyCode?.[2] ??
    ''
  let room = ''
  const cleaned = values.map((line) => {
    if (/^\d{3,4}$/.test(line)) {
      room ||= line
      return ''
    }
    return line
      .replace(roomCode, (match) => {
        if (!/\d/.test(match)) return match
        room ||= normalizeRoom(match)
        return ''
      })
      .replace(facultyCode?.[0] ?? '', '')
      .trim()
  })
  const batches = []
  const subject = cleaned
    .filter((value) => !(faculty && facultyPattern.test(value)))
    .map((value) =>
      value.replace(batchCode, (_, prefix, shortPrefix, number) => {
        batches.push((prefix || shortPrefix).toUpperCase() + (/[Il|]/i.test(number) ? '1' : number))
        return ''
      }),
    )
    .join(' ')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/^[\s,;/|()\-–]+|[\s,;/|()\-–]+$/g, '')
    .trim()
  if (!/\p{L}/u.test(subject) && !batches.length && !room) return
  return {
    subject: /\p{L}/u.test(subject) ? subject.slice(0, 100) : '',
    room: room.slice(0, 100) || 'TBA',
    faculty: faculty.slice(0, 100),
    batches: [...new Set(batches)],
  }
}

function afternoon(range, previousEnd) {
  if (!range.explicit && previousEnd >= 12 * 60 && range.start < 7 * 60 && range.end < 8 * 60) {
    return { ...range, start: range.start + 12 * 60, end: range.end + 12 * 60 }
  }
  return range
}

function cells(boxes, row) {
  const inside = boxes.filter((box) => box.y > row.top && box.y < row.bottom)
  return row.lines.slice(1).map((right, i) => {
    const left = row.lines[i]
    return {
      left,
      right,
      x: (left + right) / 2,
      boxes: inside
        .filter((b) => b.x > left && b.x < right)
        .sort((a, b) => (Math.abs(a.y - b.y) < 0.008 ? a.x - b.x : a.y - b.y)),
    }
  })
}

function extractGrid(boxes, rows) {
  const headerIndex = rows.findIndex(
    (row) =>
      boxes.filter((box) => box.y > row.top && box.y < row.bottom && weekdays.test(box.text))
        .length >= 2,
  )
  if (headerIndex < 0) return
  const header = cells(boxes, rows[headerIndex])
  const firstDay = header.findIndex((cell) => cell.boxes.some((box) => weekdays.test(box.text)))
  if (firstDay < 1) return
  const timeColumn = header[firstDay - 1]
  const dayColumns = header.slice(firstDay).flatMap((cell) => {
    const label = cell.boxes.find((box) => weekdays.test(box.text))?.text
    return label ? [{ ...cell, day: dayIndex.indexOf(label.toLowerCase().slice(0, 3)) }] : []
  })
  if (dayColumns.length < 2) return
  const defaultRoom = headerRoom(boxes, rows[headerIndex].top)

  const entries = []
  let missingTimes = 0
  let missingBatches = 0
  let previousEnd = 0
  let started = false
  for (const row of rows.slice(headerIndex + 1)) {
    const timeText = boxes
      .filter(
        (box) =>
          box.y > row.top &&
          box.y < row.bottom &&
          box.x > timeColumn.left &&
          box.x < timeColumn.right,
      )
      .sort((a, b) => a.x - b.x)
    const printed = timeRange(
      timeText
        .map((box) => box.text)
        .join(' ')
        .replace(/[°*]+$/g, ''),
    )
    if (!printed) {
      if (started && row.lines.length < header.length - 1) break
      if (timeText.length && row.lines.length >= header.length - 1) missingTimes += 1
      continue
    }
    const range = afternoon(printed, previousEnd)
    previousEnd = range.end
    started = true
    for (const { day, left, right } of dayColumns) {
      if (day > 5) continue
      const edgeTolerance = (right - left) * 0.16
      const dividers = row.lines.filter(
        (x) => x > left + edgeTolerance && x < right - edgeTolerance,
      )
      const parts = cells(boxes, { ...row, lines: [left, ...dividers, right] })
      for (const part of parts) {
        const details = readCell(part.boxes)
        if (!details) continue
        if (!details.subject) {
          const preceding = entries.findLast(
            (entry) =>
              entry.day === day &&
              entry.end === range.start &&
              entry.split &&
              entry.x > part.left &&
              entry.x < part.right &&
              parts.length > 1 &&
              (!entry.batches.length ||
                !details.batches.length ||
                details.batches.every((batch) => entry.batches.includes(batch))),
          )
          if (preceding) {
            preceding.end = range.end
            if (details.room !== 'TBA') preceding.room = details.room
            if (details.batches.length) preceding.batches = details.batches
          } else if (parts.length > 1 || details.batches.length) missingBatches += 1
          continue
        }
        entries.push({
          ...details,
          day,
          start: range.start,
          end: range.end,
          x: part.x,
          split: parts.length > 1,
        })
      }
    }
  }
  const unresolved =
    entries.filter((entry) => entry.split && !entry.batches.length).length + missingBatches
  const classes = entries.map(({ x, split, ...lecture }) => {
    if (lecture.room === 'TBA' && defaultRoom) lecture.room = defaultRoom
    return split && !lecture.batches.length ? { ...lecture, needsBatch: true } : lecture
  })
  return { classes, unresolved, missingTimes }
}

function extractPage(boxes) {
  const days = boxes
    .filter(({ text }) => weekdays.test(text))
    .map((box) => ({ ...box, day: dayIndex.indexOf(box.text.toLowerCase().slice(0, 3)) }))
  const times = boxes.flatMap((box) => {
    const range = timeRange(box.text)
    return range ? [{ ...box, ...range }] : []
  })
  const horizontal = {
    days: line(days, 'y', 'x', 0.018),
    times: line(times, 'x', 'y', 0.035),
    dayAxis: 'x',
    timeAxis: 'y',
  }
  const vertical = {
    days: line(days, 'x', 'y', 0.035),
    times: line(times, 'y', 'x', 0.018),
    dayAxis: 'y',
    timeAxis: 'x',
  }
  const layouts = [horizontal, vertical]
    .filter(
      (layout) => new Set(layout.days.map((d) => d.day)).size >= 2 && layout.times.length >= 2,
    )
    .sort((a, b) => b.days.length * b.times.length - a.days.length * a.times.length)
  const layout = layouts[0]
  if (!layout) return []

  const { dayAxis, timeAxis } = layout
  const defaultRoom =
    timeAxis === 'y' ? headerRoom(boxes, Math.min(...layout.days.map((day) => day.top))) : undefined
  const dayHeader = Math.max(...layout.days.map((d) => (timeAxis === 'y' ? d.bottom : d.right)))
  const timeHeader = Math.max(...layout.times.map((t) => (dayAxis === 'y' ? t.bottom : t.right)))
  const dayBands = slotBands(layout.days, timeHeader, dayAxis)
  const timeBands = slotBands(layout.times, dayHeader, timeAxis)
  // Successive unsuffixed times can wrap into the afternoon after a noon period.
  let previousEnd = 0
  for (const { anchor } of timeBands) {
    if (
      !anchor.explicit &&
      previousEnd >= 12 * 60 &&
      anchor.start < 7 * 60 &&
      anchor.end < 8 * 60
    ) {
      anchor.start += 12 * 60
      anchor.end += 12 * 60
    }
    previousEnd = anchor.end
  }

  const classes = []
  for (const day of dayBands) {
    if (day.anchor.day > 5) continue
    for (const slot of timeBands) {
      const inside = boxes
        .filter(
          (box) =>
            box[dayAxis] >= Math.max(day.low, timeHeader) &&
            box[dayAxis] < day.high &&
            box[timeAxis] >= Math.max(slot.low, dayHeader) &&
            box[timeAxis] < slot.high &&
            !weekdays.test(box.text) &&
            !timeRange(box.text),
        )
        .sort((a, b) => (Math.abs(a.y - b.y) < 0.008 ? a.x - b.x : a.y - b.y))
      const details = readCell(inside)
      if (details?.subject)
        classes.push({
          ...details,
          room: details.room === 'TBA' && defaultRoom ? defaultRoom : details.room,
          day: day.anchor.day,
          start: slot.anchor.start,
          end: slot.anchor.end,
        })
    }
  }
  return classes
}

export function extractTimetable(pages) {
  const unique = new Map()
  let unrecognizedPages = 0
  let unresolved = 0
  let unreadableTimes = 0
  for (const page of pages) {
    const boxes = textBoxes(page.detections)
    const grid = extractGrid(boxes, page.rows)
    const classes = grid?.classes ?? extractPage(boxes)
    unresolved += grid?.unresolved ?? 0
    unreadableTimes += grid?.missingTimes ?? 0
    if (!classes.length) unrecognizedPages += 1
    for (const lecture of classes) unique.set(JSON.stringify(lecture), lecture)
  }
  return {
    classes: [...unique.values()].sort((a, b) => a.day - b.day || a.start - b.start),
    unrecognizedPages,
    unresolved,
    unreadableTimes,
  }
}
