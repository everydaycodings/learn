// A flat pixel-art penguin, 1 byte per pixel. Every region is one flat grey, so 16-pixel runs repeat:
// exactly the situation in which ECB leaks. Drawn in a 128x96 space and doubled.
export const W = 256 // a multiple of 16: every image row is 16 whole blocks
export const H = 192

const BG = 0xe6, SNOW = 0xcf, BODY = 0x2a, BELLY = 0xfa, BEAK = 0x96, EYE = 0xfa, PUPIL = 0x10

type Shape = [grey: number, cx: number, cy: number, rx: number, ry: number]
// Painted in order; later shapes cover earlier ones.
const SHAPES: Shape[] = [
  [SNOW, 64, 88, 50, 7],
  [BEAK, 52, 89, 10, 4], [BEAK, 76, 89, 10, 4], // feet
  [BODY, 34, 62, 11, 22], [BODY, 94, 62, 11, 22], // flippers
  [BODY, 64, 56, 28, 34], [BODY, 64, 28, 16, 14], // body, head
  [BELLY, 64, 64, 18, 24],
  [BEAK, 64, 34, 9, 4],
  [EYE, 56, 28, 4, 4], [EYE, 72, 28, 4, 4], [PUPIL, 57, 28, 2, 2], [PUPIL, 71, 28, 2, 2],
]

function pixel(x: number, y: number): number {
  const u = (x + 0.5) / 2, v = (y + 0.5) / 2
  let g = BG
  for (const [grey, cx, cy, rx, ry] of SHAPES) if (((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1) g = grey
  return g
}

export const PENGUIN: number[] = Array.from({ length: W * H }, (_, i) => pixel(i % W, Math.floor(i / W)))
