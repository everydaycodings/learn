// Fingerprints: one mark per recipient, a trace of a leak, and a signed label. Run with: node fingerprint.ts
import { createHash, createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto"

const W = 48, H = 32
const MASTER = 20261222
const STRENGTH = 4
const ALPHA = 1e-6
const RECIPIENTS = 8
const SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60" // RFC 8032 test seed. A real signing key is random and secret.
const clamp = (v: number) => Math.max(0, Math.min(255, v))

function makePicture(): number[] {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      const n = (s >>> 24) & 3
      let [r, g, b] = [70 + 3 * y, 120 + 2 * y, 200 + y]
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) [r, g, b] = [240, 200, 70]
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) [r, g, b] = [50 + 2 * y - 40, 120 + (tri << 2), 60]
      px.push((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8)
    }
  }
  return px
}

function mix32(x: number): number {
  x = x >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}
const sign = (key: number, i: number) => (mix32(key + Math.imul(i, 0x9e3779b9)) >>> 31 ? 1 : -1)
const embed = (px: number[], key: number, strength: number) => px.map((v, i) => clamp(v + strength * sign(key, i)))

function zScore(px: number[], key: number): number {
  let S = 0, Q = 0
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      const v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - W] - px[i + W]
      S += v * sign(key, i)
      Q += v * v
    }
  }
  return S / Math.sqrt(Q)
}

function tail(z: number): number {
  let t = z
  for (let k = 60; k >= 1; k--) t = z + k / t
  return Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) / t
}
function threshold(alpha: number): number {
  let lo = 3, hi = 40
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (tail(mid) > alpha) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

// @step copies
const recipientKey = (id: number) => mix32(MASTER + Math.imul(id + 1, 0x9e3779b1)) // @note One key per recipient, made from the master secret and the recipient's number. Nobody can make another recipient's key without the master.

const picture = makePicture()
const copies = Array.from({ length: RECIPIENTS }, (_, id) => embed(picture, recipientKey(id), STRENGTH)) // @note Eight pictures that look the same and differ in a pattern only the owner of the master secret can tell apart.
// @end

// @step trace
const LIMIT = threshold(ALPHA / RECIPIENTS) // @note Eight tries, so each one gets an eighth of the false-alarm budget. Otherwise an innocent recipient would be accused more often than 1 in a million.

function trace(px: number[]) {
  const z = Array.from({ length: RECIPIENTS }, (_, id) => zScore(px, recipientKey(id))) // @note Test the leaked picture against every recipient's pattern.
  return { z, accused: z.flatMap((v, id) => (v > LIMIT ? [id] : [])) } // @note Accuse only those above the limit. The highest score alone proves nothing.
}
// @end

const brighten = (px: number[], d: number) => px.map((v) => clamp(v + d))
const noise = (px: number[], amp: number) => px.map((v, i) => clamp(v + (mix32(99 + Math.imul(i, 0x9e3779b9)) % (2 * amp + 1)) - amp))
const average = (pics: number[][]) => pics[0].map((_, i) => Math.floor((2 * pics.reduce((a, p) => a + p[i], 0) + pics.length) / (2 * pics.length))) // @note The colluders' attack: average their copies, so each pattern is left at about 1 / (number of colluders) of its strength.

const list = (a: number[]) => `[${a.join(", ")}]`
const line = (z: number[], ids: number[]) => ids.map((id) => `${id}:${z[id].toFixed(2)}`).join(" ")

console.log(`copies          : ${RECIPIENTS} recipients, strength ${STRENGTH}, one pattern each`)
let t = trace(noise(brighten(copies[5], 20), 8))
console.log("leaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added")
console.log("scores          :", line(t.z, [...Array(RECIPIENTS).keys()]))
console.log(`limit           : z above ${LIMIT.toFixed(2)}`)
console.log("accused         :", list(t.accused))
for (const who of [[2, 6], [2, 5, 6]]) {
  t = trace(average(who.map((i) => copies[i])))
  console.log(`${(who.join(", ") + " average").padEnd(16)}: accused ${list(t.accused)}, scores ${line(t.z, who)}`)
}

// @step label
const labelFor = (px: number[]) => Buffer.from(`{"creator":"Hill Studio","picture_sha256":"${createHash("sha256").update(Uint8Array.from(px)).digest("hex")}"}`) // @note The label says who made the picture and holds a SHA-256 hash of every grey value.

const privateKey = createPrivateKey({ key: Buffer.from("302e020100300506032b657004220420" + SEED, "hex"), format: "der", type: "pkcs8" }) // @note Node wants a key in a wrapper format. This fixed 16-byte header says "Ed25519 private key, 32 bytes follow".
const publicKey = createPublicKey(privateKey)
const label = labelFor(copies[5])
const signature = edSign(null, label, privateKey) // @note The signature covers the label exactly. Change one character of it and the check fails.

function labelOk(px: number[], label: Buffer, signature: Buffer): boolean {
  if (!edVerify(null, label, publicKey, signature)) return false // @note First check: the label is the one the signer signed.
  return label.equals(labelFor(px)) // @note Second check: the label belongs to this picture. A single grey value changed makes the hash differ.
}
// @end

console.log("label           :", label.toString())
console.log("signature       :", signature.toString("hex"))
console.log(`${"label as sent".padEnd(16)}: ${labelOk(copies[5], label, signature) ? "accepted" : "rejected"}`)
const bright = brighten(copies[5], 1)
t = trace(bright)
console.log(`${"brightened by 1".padEnd(16)}: label ${labelOk(bright, label, signature) ? "accepted" : "rejected"}, mark still names ${list(t.accused)} (z ${t.z[5].toFixed(2)})`)
t = trace(copies[5])
console.log(`${"label cut off".padEnd(16)}: nothing to check, mark still names ${list(t.accused)} (z ${t.z[5].toFixed(2)})`)
