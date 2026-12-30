// The demo's photos, drawn here so that they are small and carry nobody's licence.
import { crc32, deflateSync } from 'node:zlib'
import type { Category } from './config/rules.ts'

const width = 320
const height = 240

type Colour = [number, number, number]
/** Shapes in pixels: a box from its corner, or a disc from its centre. */
type Shape = { box: [number, number, number, number] } | { disc: [number, number, number] }
type Part = Shape & { fill: Colour }

const ink: Colour = [23, 74, 91]
const light: Colour = [243, 239, 230]
const accent: Colour = [224, 122, 74]
const backgrounds: Colour[] = [
  [216, 228, 226],
  [235, 222, 201],
  [225, 218, 232],
  [214, 230, 210],
]

const drawings: Record<Category, Part[]> = {
  electronics: [
    { box: [80, 60, 160, 100], fill: ink },
    { box: [92, 72, 136, 76], fill: light },
    { box: [60, 164, 200, 14], fill: ink },
  ],
  light_electronics: [
    { disc: [125, 110, 34], fill: ink },
    { disc: [195, 110, 34], fill: ink },
    { box: [118, 130, 12, 60], fill: ink },
    { box: [190, 130, 12, 60], fill: ink },
  ],
  accessories: [
    { disc: [160, 90, 48], fill: accent },
    { disc: [160, 90, 30], fill: light },
    { box: [152, 130, 16, 70], fill: accent },
    { box: [168, 170, 22, 14], fill: accent },
  ],
  id_card: [
    { box: [60, 60, 200, 124], fill: light },
    { box: [78, 82, 56, 66], fill: ink },
    { box: [150, 90, 92, 10], fill: ink },
    { box: [150, 114, 72, 10], fill: ink },
    { box: [78, 162, 164, 8], fill: accent },
  ],
  clothing: [
    { box: [112, 62, 96, 128], fill: ink },
    { box: [70, 62, 42, 62], fill: ink },
    { box: [208, 62, 42, 62], fill: ink },
    { disc: [160, 62, 22], fill: light },
  ],
  books: [
    { box: [92, 50, 136, 150], fill: accent },
    { box: [108, 50, 6, 150], fill: ink },
    { box: [130, 80, 76, 12], fill: light },
    { box: [130, 102, 52, 8], fill: light },
  ],
  stationery: [
    { box: [146, 40, 30, 140], fill: accent },
    { box: [146, 40, 30, 22], fill: ink },
    { box: [152, 180, 18, 14], fill: light },
    { box: [157, 194, 8, 12], fill: ink },
  ],
  other: [
    { box: [106, 90, 108, 110], fill: ink },
    { box: [130, 56, 60, 14], fill: ink },
    { box: [130, 56, 12, 38], fill: ink },
    { box: [178, 56, 12, 38], fill: ink },
  ],
}

const covers = (part: Shape, x: number, y: number) => {
  if ('disc' in part) return (x - part.disc[0]) ** 2 + (y - part.disc[1]) ** 2 <= part.disc[2] ** 2
  const [left, top, across, down] = part.box
  return x >= left && x < left + across && y >= top && y < top + down
}

/** A PNG chunk: length, name, data and checksum. */
function chunk(name: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(name), data])
  const framed = Buffer.alloc(body.length + 8)
  framed.writeUInt32BE(data.length, 0)
  body.copy(framed, 4)
  framed.writeUInt32BE(crc32(body), body.length + 4)
  return framed
}

/** A flat drawing of the category. `variant` picks the background. */
export function drawing(category: Category, variant: number): Buffer {
  const background = backgrounds[variant % backgrounds.length]!
  // Each row starts with its filter type, 0 for none.
  const rows = Buffer.alloc(height * (width * 3 + 1))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const part = drawings[category].findLast((each) => covers(each, x, y))
      rows.set(part?.fill ?? background, y * (width * 3 + 1) + 1 + x * 3)
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  // Eight bits a channel, red green and blue.
  header.set([8, 2], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
