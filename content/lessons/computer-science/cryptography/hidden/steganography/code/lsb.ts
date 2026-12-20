// Hide a message in the lowest bit of a picture's colour values. No imports needed.
const W = 48, H = 32
const MESSAGE = Array.from(new TextEncoder().encode("MEET AT 6"))
const KEY = 20261220

const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0 // @note A tiny number generator, 32 bits wide. It makes the same noise and the same order everywhere.

// @step picture
function makePicture(): number[] {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & 3 // @note Camera-like noise, 0 to 3, added to red, green and blue alike.
      let [r, g, b] = [70 + 3 * y, 120 + 2 * y, 200 + y] // @note Sky, lighter towards the horizon.
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) [r, g, b] = [240, 200, 70] // @note The sun: every pixel within 5 steps of (36, 8).
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) [r, g, b] = [50 + 2 * y - 40, 120 + (tri << 2), 60] // @note Zigzag hills along the bottom.
      px.push(r + n, g + n, b + n) // @note Three numbers per pixel, each 0 to 255, row by row.
    }
  }
  return px
}
// @end

// @step bits
const toBits = (data: number[]) => data.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1)) // @note Each byte becomes eight bits, the top bit first.

function fromBits(bits: number[]): number[] {
  const out: number[] = []
  for (let k = 0; k + 8 <= bits.length; k += 8) out.push(bits.slice(k, k + 8).reduce((a, bit) => a * 2 + bit, 0)) // @note Eight bits back into one byte.
  return out
}

const stream = (data: number[]) => [...toBits([data.length >> 8, data.length & 255]), ...toBits(data)] // @note Two length bytes first, so the reader knows where to stop.
// @end

// @step hide
function hide(px: number[], data: number[], order?: number[]): number[] {
  const bits = stream(data)
  if (bits.length > px.length) throw new Error("message too long for this picture") // @note One bit per value is all the room there is.
  const out = px.slice() // @note Work on a copy, so the cover stays as it was.
  bits.forEach((bit, i) => {
    const at = order ? order[i] : i // @note Without a key the bits go in from the top. With one, to the places the key picks.
    out[at] = (out[at] & 254) | bit // @note 254 is 11111110: clear the lowest bit, then put the message bit there.
  })
  return out
}
// @end

// @step reveal
function reveal(px: number[], order?: number[]): number[] {
  const low = (i: number) => px[order ? order[i] : i] & 1 // @note Read only the lowest bit of the i-th place.
  let n = 0
  for (let i = 0; i < 16; i++) n = n * 2 + low(i) // @note The first 16 bits are the length in bytes.
  if (16 + n * 8 > px.length) return [] // @note A length that cannot fit means this is not our message (wrong key, or a damaged picture).
  return fromBits(Array.from({ length: n * 8 }, (_, i) => low(16 + i)))
}
// @end

// @step spread
function keyedOrder(n: number, key: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i)
  let s = key >>> 0
  for (let i = n - 1; i > 0; i--) { // @note A shuffle of all the places 0 to n-1, steered by the key.
    s = lcg(s)
    const j = (s >>> 8) % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}
// @end

const text = (b: number[]) => new TextDecoder().decode(new Uint8Array(b))
const cover = makePicture()
console.log(`picture  : ${W} x ${H}, ${cover.length} values, room for ${Math.floor((cover.length - 16) / 8)} bytes`)
console.log("first six:", ...cover.slice(0, 6))

const stego = hide(cover, MESSAGE)
console.log(`hidden   : ${stream(MESSAGE).length} bits, ${cover.filter((v, i) => v !== stego[i]).length} values changed, biggest change ${Math.max(...cover.map((v, i) => Math.abs(v - stego[i])))}`)
console.log("revealed :", text(reveal(stego)))

const order = keyedOrder(cover.length, KEY)
const spread = hide(cover, MESSAGE, order)
console.log("spread   : first places", ...order.slice(0, 5))
console.log("spread revealed :", text(reveal(spread, order)))
console.log("wrong key reads it :", text(reveal(spread, keyedOrder(cover.length, KEY + 1))) === "MEET AT 6")
