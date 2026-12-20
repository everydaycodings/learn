// Encrypt with AES-256-GCM first, then hide the sealed bytes in a picture. Node's built-in crypto.
import { createCipheriv, createDecipheriv } from "node:crypto"

const W = 48, H = 32
const KEY = Buffer.from(Array.from({ length: 32 }, (_, i) => i)) // @note A fixed demo key, so the output is the same every run. A real key is random, secret and never in source code.
const NONCE = Buffer.from(Array.from({ length: 12 }, (_, i) => 0xa0 + i)) // @note A fixed demo nonce for the same reason. A real one is fresh for every message.

const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0

function makePicture(): number[] { // the same picture as the previous listing
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & 3
      let [r, g, b] = [70 + 3 * y, 120 + 2 * y, 200 + y]
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) [r, g, b] = [240, 200, 70]
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) [r, g, b] = [50 + 2 * y - 40, 120 + (tri << 2), 60]
      px.push(r + n, g + n, b + n)
    }
  }
  return px
}

const stream = (data: number[]) => [data.length >> 8, data.length & 255, ...data].flatMap((byte) => Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1))

function hide(px: number[], data: number[]): number[] {
  const out = px.slice()
  stream(data).forEach((bit, i) => { out[i] = (out[i] & 254) | bit })
  return out
}

function reveal(px: number[]): number[] {
  const n = px.slice(0, 16).reduce((a, v) => a * 2 + (v & 1), 0)
  if (16 + n * 8 > px.length) return []
  const bits = px.slice(16, 16 + n * 8).map((v) => v & 1)
  return Array.from({ length: n }, (_, k) => bits.slice(k * 8, k * 8 + 8).reduce((a, bit) => a * 2 + bit, 0))
}

// @step seal
const aadOf = (px: number[]) => Buffer.from([W, H, ...px.map((v) => v & 254)]) // @note Everything about the picture except its lowest bits. Hiding never changes these, so sender and reader get the same bytes.

function seal(px: number[], message: string): number[] {
  const c = createCipheriv("aes-256-gcm", KEY, NONCE)
  c.setAAD(aadOf(px)) // @note The picture's upper bits are authenticated: the tag fails if they change.
  const ct = Buffer.concat([c.update(message, "utf8"), c.final()]) // @note Encrypt first.
  return [...NONCE, ...ct, ...c.getAuthTag()] // @note The result is nonce, then ciphertext, then the 16-byte tag.
}
// @end

// @step open
function openSealed(px: number[]): string | null {
  const blob = reveal(px) // @note Find the bytes in the lowest bits, exactly as before.
  if (blob.length < 28) return null // @note Too short to hold a nonce and a tag.
  try {
    const d = createDecipheriv("aes-256-gcm", KEY, Buffer.from(blob.slice(0, 12)))
    d.setAAD(aadOf(px))
    d.setAuthTag(Buffer.from(blob.slice(-16)))
    return Buffer.concat([d.update(Buffer.from(blob.slice(12, -16))), d.final()]).toString() // @note final() throws when the tag does not fit, before anything is returned.
  } catch {
    return null // @note Damaged or changed: say so, and hand back nothing at all.
  }
}
// @end

const cover = makePicture()
const blob = seal(cover, "MEET AT 6")

// @step hide
const stego = hide(cover, blob) // @note The hidden bytes now look like random noise, because that is what ciphertext is.
// @end
const used = stream(blob).length
console.log(`sealed   : ${blob.length} bytes, ${Buffer.from(blob).toString("hex")}`)
console.log(`hidden   : ${used} bits, ${cover.filter((v, i) => v !== stego[i]).length} values changed`)
console.log("opened   :", openSealed(stego))

// @step attack
const verdict = (px: number[]) => { const got = openSealed(px); return got === null ? "rejected" : "accepted: " + got }
const withChange = (px: number[], i: number, delta: number) => px.map((v, k) => (k === i ? v ^ delta : v))

console.log("one hidden bit flipped         :", verdict(withChange(stego, 40, 1))) // @note Changes the ciphertext, so the tag fails.
console.log("one upper bit changed elsewhere:", verdict(withChange(stego, used + 100, 2))) // @note Not a hidden bit at all, but the tag covers the picture, so it fails too.
console.log("whole picture brightened by 1  :", verdict(stego.map((v) => v + 1))) // @note Every lowest bit flips, so the message is damaged.
console.log("unused lowest bit flipped      :", verdict(withChange(stego, used + 100, 1))) // @note Past the end of the message there is nothing to protect, so this is not noticed.
// @end
