// One-time codes the way RFC 4226 and RFC 6238 describe them, with alice's secret. Node built-ins only.
import { createHmac, timingSafeEqual } from "node:crypto"

const ALICE = "HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X" // the secret shown to alice as text, base32
const NOW = 1700000000 // a moment in unix seconds: 20 seconds into step 56666666

// @step base32
function base32Decode(text: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
  const clean = text.toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "")
  const bits = [...clean].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("") // @note Each letter is five bits: its place in the alphabet.
  const out: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)) // @note Cut into groups of 8 bits. Spare bits at the end are padding and are dropped.
  return Buffer.from(out)
}
// @end

// @step hotp
function hotp(key: Buffer, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter)) // @note The counter as 8 bytes, biggest byte first (big-endian).
  const digest = createHmac("sha1", key).update(msg).digest() // @note HMAC-SHA-1: 20 bytes that only someone with the key can make.
  const offset = digest[19] & 0x0f // @note The last 4 bits of the last byte pick where to read.
  const number = digest.readUInt32BE(offset) & 0x7fffffff // @note Four bytes from there, with the top bit cleared.
  return String(number % 10 ** digits).padStart(digits, "0") // @note Keep the last digits and pad with zeros, so 026920 stays six characters.
}
// @end

// @step totp
const timeStep = (unix: number, period = 30) => Math.floor(unix / period) // @note TOTP is HOTP whose counter is the number of whole 30-second steps since 1970.
const totp = (key: Buffer, unix: number, digits = 6) => hotp(key, timeStep(unix), digits)
// @end

// @step verify
function sameText(a: string, b: string): boolean {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)) // @note A comparison that takes the same time wherever the texts differ.
}

function verify(key: Buffer, code: string, now: number, lastStep: number, window = 1): [string, number | null] {
  const here = timeStep(now)
  let replay: number | null = null
  for (let step = here - window; step <= here + window; step++) { // @note Look one step back and one forward, for clocks that disagree a little.
    if (!sameText(hotp(key, step), code)) continue
    if (step > lastStep) return ["accepted", step]
    replay = step // @note The code is right but its step was already used, or is older than one that was. Refuse it.
  }
  return replay !== null ? ["replay", replay] : ["wrong", null]
}
// @end

// @step demo
const uri = (secret: string, issuer: string, account: string) =>
  `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30` // @note What the QR code carries. The app reads the secret from it.

const show = (label: string, value: string | number) => console.log(`${label.padEnd(22)} : ${value}`)
const rfc = Buffer.from("12345678901234567890")
show("rfc4226 counter 0", hotp(rfc, 0))
show("rfc4226 counter 9", hotp(rfc, 9))
show("rfc6238 t=59, 8 digits", totp(rfc, 59, 8))
const key = base32Decode(ALICE)
show("alice secret", ALICE)
show("alice uri", uri(ALICE, "example.com", "alice@example.com"))
show("alice step", timeStep(NOW))
show("alice code", totp(key, NOW))
let last = -1
const tries: [string, string, number][] = [
  ["submit code", totp(key, NOW), NOW],
  ["submit it again", totp(key, NOW), NOW],
  ["step before (slow)", totp(key, NOW - 30), NOW],
  ["next code, 30 s later", totp(key, NOW + 30), NOW + 30],
  ["code from 120 s ago", totp(key, NOW - 90), NOW + 30],
]
for (const [label, code, at] of tries) {
  const [result, step] = verify(key, code, at, last)
  if (result === "accepted") last = step! // @note Only an accepted code moves lastStep forward.
  show(label, step === null ? result : `${result} step ${step}`)
}
// @end
