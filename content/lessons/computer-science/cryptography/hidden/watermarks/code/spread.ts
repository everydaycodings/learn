// A spread-spectrum watermark on a grey picture. Run with: node spread.ts
const W = 48, H = 32
const KEY = 20261221
const STRENGTH = 4
const ALPHA = 1e-6
const clamp = (v: number) => Math.max(0, Math.min(255, v))

// @step picture
function makePicture(): number[] {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      const n = (s >>> 24) & 3 // @note Camera-like noise, 0 to 3, the same picture as the steganography lessons.
      let [r, g, b] = [70 + 3 * y, 120 + 2 * y, 200 + y] // @note Sky, lighter towards the horizon.
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) [r, g, b] = [240, 200, 70] // @note The sun.
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) [r, g, b] = [50 + 2 * y - 40, 120 + (tri << 2), 60] // @note Zigzag hills.
      px.push((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8) // @note Red, green and blue become one grey value. The weights add up to 256, so the shift by 8 divides by 256.
    }
  }
  return px
}
// @end

// @step pattern
function mix32(x: number): number {
  x = x >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) // @note A scrambler for 32-bit numbers: shifts, XORs and multiplies. It is a toy. A real mark takes its pattern from a keyed cryptographic generator.
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}

const sign = (key: number, i: number) => (mix32(key + Math.imul(i, 0x9e3779b9)) >>> 31 ? 1 : -1) // @note Place i of the pattern for this key: +1 or -1. The same key always gives the same pattern, and a different key gives an unrelated one.
// @end

// @step embed
const embed = (px: number[], key: number, strength: number) => px.map((v, i) => clamp(v + strength * sign(key, i))) // @note Every grey value moves up or down by the strength. Clamping keeps it between 0 and 255.
// @end

// @step detect
function detect(px: number[], w: number, h: number, key: number, ox = 0, oy = 0, w0 = W) {
  let S = 0, Q = 0, m = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w] // @note High-pass: four times the pixel, minus its four neighbours. Smooth areas and brightness give 0, so what is left is fine grain.
      S += v * sign(key, (y + oy) * w0 + x + ox) // @note Multiply each value by the pattern's sign and add up. A matching pattern makes every term count the same way.
      Q += v * v // @note The sum of squares measures how big the grain is, which sets how large a chance match can be.
      m++
    }
  }
  return { S, Q, m }
}

const zOf = (d: { S: number; Q: number }) => d.S / Math.sqrt(d.Q) // @note How many typical chance wobbles the match is above zero.
// @end

// @step threshold
function tail(z: number): number {
  let t = z
  for (let k = 60; k >= 1; k--) t = z + k / t // @note A continued fraction for the area under the normal curve beyond z. It is accurate from z = 3 up.
  return Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) / t
}

function threshold(alpha: number): number {
  let lo = 3, hi = 40
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (tail(mid) > alpha) lo = mid // @note Halve the gap 60 times: lo always has a false alarm rate above alpha and hi never does.
    else hi = mid
  }
  return (lo + hi) / 2
}
// @end

// @step attacks
const brighten = (px: number[], d: number) => px.map((v) => clamp(v + d))
const noise = (px: number[], amp: number) => px.map((v, i) => clamp(v + (mix32(99 + Math.imul(i, 0x9e3779b9)) % (2 * amp + 1)) - amp))
const roundTo = (px: number[], q: number) => px.map((v) => Math.min(255, Math.floor((v + q / 2) / q) * q)) // @note The lossy heart of compression: snap every value to the nearest multiple of q.
const blankRightHalf = (px: number[]) => px.map((v, i) => (i % W >= W / 2 ? 128 : v))
const cut = (px: number[], x0: number, y0: number, cw: number, ch: number) => {
  const out: number[] = []
  for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) out.push(px[y * W + x])
  return out
}
function blur(px: number[]): number[] {
  const out = px.slice()
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      let s = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += px[(y + dy) * W + x + dx]
      out[y * W + x] = Math.floor((s + 4) / 9) // @note Each pixel becomes the mean of itself and its eight neighbours.
    }
  }
  return out
}
// @end

const show = (label: string, px: number[], w = W, h = H, key = KEY, ox = 0, oy = 0) => {
  const d = detect(px, w, h, key, ox, oy)
  console.log(`${label.padEnd(31)}: z = ${zOf(d).toFixed(2).padStart(6)}   score = ${(d.S / (4 * d.m)).toFixed(2).padStart(5)}`)
}

const picture = makePicture()
const marked = embed(picture, KEY, STRENGTH)
console.log(`picture                        : ${W} x ${H}, grey values ${Math.min(...picture)} to ${Math.max(...picture)}`)
console.log(`mark                           : strength ${STRENGTH}, ${picture.filter((v, i) => v !== marked[i]).length} of ${picture.length} values changed, by ${Math.max(...picture.map((v, i) => Math.abs(v - marked[i])))}`)
show("unmarked picture, right key", picture)
show("marked picture, right key", marked)
show("marked picture, wrong key", marked, W, H, KEY + 1)
const limit = threshold(ALPHA)
console.log(`limit, false alarm 1 in ${Math.round(1 / ALPHA)} : z = ${limit.toFixed(2)}`)
let worst = -99, above = 0
for (let k = 0; k < 1000; k++) {
  const z = zOf(detect(marked, W, H, 1000 + k * 7919))
  worst = Math.max(worst, z)
  if (z > limit) above++
}
console.log(`1000 wrong keys                : highest z = ${worst.toFixed(2)}, above the limit: ${above}`)
show("brightened by 20", brighten(marked, 20))
show("noise of up to 16 added", noise(marked, 16))
show("rounded to multiples of 16", roundTo(marked, 16))
show("right half painted grey", blankRightHalf(marked))
show("blurred", blur(marked))
const cropped = cut(marked, 3, 2, 40, 24)
show("cut, offset unknown", cropped, 40, 24)
show("cut, offset known (3, 2)", cropped, 40, 24, KEY, 3, 2)
let best = { z: -99, ox: 0, oy: 0 }
for (let oy = 0; oy < 5; oy++) for (let ox = 0; ox < 5; ox++) {
  const z = zOf(detect(cropped, 40, 24, KEY, ox, oy))
  if (z > best.z) best = { z, ox, oy }
}
console.log(`cut, 25 offsets searched       : best z = ${best.z.toFixed(2)} at (${best.ox}, ${best.oy}), limit for 25 tries = ${threshold(ALPHA / 25).toFixed(2)}`)
