// Entry order follows the latest Figma plans: top, west, central, east, bottom.
type Floor = {
  label: string
  top: string[]
  west: string[]
  middle: string[]
  east: string[]
  bottom: string[]
}
const details = [
  [
    'Fire Fighting output at ceiling level',
    'AHU|Mini Auditorium|CR LG 1|WC|Exit',
    'Cafeteria|Cafeteria (AC)|Faculty Dining',
    ' |Pantry|Exit|WC|Exit',
    'Services|Exit|Electrical Panel Room|Exit|WC|Maintenance Room',
  ],
  [
    'AMU Room 1| |Exit|Exam 2|Exam 3',
    ' |Exam 1|CR G2|CR G1|WC|Exit',
    'CR G4|CR G5|Admin Department|Conference Room',
    'CR G3|Exit|Up|Down',
    'Server Room|IBMS Room| | ',
  ],
  [
    '',
    'CR 103|CR 102|CR 101|WC|Exit|CL 101 & CL 102',
    'CR 107|CR 108|CR 106|CR 105',
    'CR 104|Exit|NA|Exit',
    'Hardware Lab 3|Hardware Lab 2|Hardware Lab 1|Dean Office',
  ],
  [
    '',
    'Library|TR 203|TR 202|TR 201|WC|Exit',
    'CR 208|CR 209|CR 207|CR 206',
    'CR 203|Exit|CR 204|CR 205|Exit',
    'CR 202|CR 201|CC 201|Physics Lab',
  ],
  [
    '',
    'CR 303|TR 302|TR 301|Girls Common Room|WC|Exit',
    'CR 309|CR 310|CR 308|CR 307',
    'CR 304|Exit|CR 305|CR 306|Exit',
    'CR 302|CR 301|CC 301|TR 303',
  ],
  [
    '',
    'CL 406|CL 405|CL 404|CL 403|CL 402|CL 401|WC|Exit',
    'CR 407|CR 408|CR 406|CR 405',
    'Photocopier|ES Lab|DE Lab|Exit|CR 403|CR 404|Exit',
    'CR 402|CR 401| |CL 408|CL 407|TR 401',
  ],
  [
    '',
    'CR 503|CL 501|TR 501|Boys Common Room|WC|Exit',
    'CR 508|CR 509|CR 507|CR 506',
    'CL 501|CL 503|Exit|CR 504|CR 505|Exit',
    'CR 502|CR 501| |CL 506|CL 505|CL 504',
  ],
  [
    '',
    'CR 604|CL 601|TR 601|CR 603|WC|Exit',
    'CR 608|CR 609|CR 607|CR 606',
    'Common Component Studio|Advanced Communication Lab|Basic Communication Lab|Exit|CL 602|CL 603|CR 605|Exit',
    'CR 602|CR 601| |AI Lab|Robotics Lab',
  ],
  [
    'WC|Exit|Faculty Area 701',
    'Library|WC|Exit|Library Baggage Counter',
    'CL 706|CC 702|CR 704|CR 703',
    'CR 702|Exit|CL 701|CL 702|CL 703|CL 704|Exit',
    'CC 701|CR 701| |AR/VR Lab|FA 702|CL 705',
  ],
  [
    'Faculty Area 802|WC|Exit|Additive Manufacturing Lab|Faculty Area 801',
    'Pneumatic Lab|Sensor IOT Lab|Automation Lab|CL 801|Hydraulics Lab|WC|Exit|Placement Office 2',
    'V.C. Room 1|V.C. Room 2|CC 803|CC 802',
    'CC 801|Exit|CL 802|CL 803|Recording Studio|Balcony Sitting Area|Exit',
    'Career Development Cell & Placement Office 1|Placement Office 3|CL 804|CR 801',
  ],
]
export const floors: Floor[] = details.map(([top, west, middle, east, bottom], i) => ({
  label: ['LG', 'G', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][i],
  top: (top || 'Faculty Area ' + (i - 1) + '02|WC|Exit|Faculty Area ' + (i - 1) + '01').split('|'),
  west: west.split('|'),
  middle: middle.split('|'),
  east: east.split('|'),
  bottom: bottom.split('|'),
}))
export const floorName = (i: number) =>
  i === 1 ? 'Ground Floor' : i === 0 ? 'Floor LG' : 'Floor ' + (i - 1)
export const rooms = floors.flatMap((f, i) =>
  [...new Set([...f.top, ...f.west, ...f.middle, ...f.east, ...f.bottom])]
    .filter((name) => name.trim() && name !== 'NA')
    .map((name) => ({ name, i })),
)
const normalize = (v: string) =>
  v
    .toLowerCase()
    .replace(/^e[. ]+/, '')
    .replace(/[^a-z0-9]/g, '')
export function searchRooms(q: string) {
  const term = normalize(q)
  return term
    ? rooms
        .filter((r) => normalize(r.name).includes(term))
        .sort((a, b) => Number(normalize(b.name) === term) - Number(normalize(a.name) === term))
    : []
}
