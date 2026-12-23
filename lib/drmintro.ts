// A toy DRM loop for "What DRM is": encrypt a film once, a license server that wraps the content key for one device,
// and a content decryption module (CDM) that unwraps it. Everything the lesson shows comes from here.
// This is NOT any real system's license format. Real formats differ, and some are not public.
// Built on AES from lib/aes.ts: CTR mode (NIST SP 800-38A) and key wrap (RFC 3394, written below).
import { encrypt as aesBlock } from "./aes.ts"
import { decryptBlock } from "./modes.ts"

export type Bytes = number[]

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (h: string): Bytes => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))
export const fromText = (s: string): Bytes => Array.from(new TextEncoder().encode(s))
export const toText = (b: Bytes) => new TextDecoder().decode(new Uint8Array(b))

// Running example for the whole topic (made up for the course).
export const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
export const CONTENT_KEY = "8a2f2a112c8b2bb32350df1dc6e93ae1"
export const IV = "f0e1d2c3b4a59687" // 8 bytes, written next to the file
export const FILM = "Lighthouse, frame 1" // a few bytes standing in for a film
export const RENTAL_ENDS = 7 // the license says: play until day 7

// Two devices the license server knows. Each holds one secret key that never leaves it (in the toy: a value here).
export const DEVICES: Record<string, string> = {
  "alice-phone": "0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6",
  "bob-tv": "9f8e7d6c5b4a39281706f5e4d3c2b1a0",
}
// Who has paid for which key ID.
export const ENTITLEMENTS: Record<string, string[]> = { alice: [KEY_ID], bob: [] }

/** AES-128 in counter mode as the CENC scheme uses it: counter block = 8-byte IV, then an 8-byte counter from 0. */
export const be8 = (n: number): Bytes => { const c: Bytes = new Array(8).fill(0); for (let i = 7, v = n; i >= 0; i--, v = Math.floor(v / 256)) c[i] = v % 256; return c }
export const ctrBlock = (iv8: Bytes, n: number): Bytes => [...iv8, ...be8(n)]
export function ctrCrypt(key: Bytes, iv8: Bytes, data: Bytes): Bytes {
  return data.map((b, i) => b ^ aesBlock(ctrBlock(iv8, Math.floor(i / 16)), key)[i % 16])
}
/** Same function the other way round, from a full 16-byte starting counter (for the NIST vector). */
export function ctrFrom(key: Bytes, counter16: Bytes, data: Bytes): Bytes {
  const inc = (c: Bytes, n: number) => { const o = c.slice(); for (let i = 15, carry = n; i >= 0 && carry; i--) { const v = o[i] + carry; o[i] = v & 255; carry = v >> 8 } return o }
  return data.map((b, i) => b ^ aesBlock(inc(counter16, Math.floor(i / 16)), key)[i % 16])
}

const A6 = new Array(8).fill(0xa6)
/** RFC 3394 key wrap: data is 16 or more bytes, a multiple of 8. Output is 8 bytes longer. */
export function wrap(kek: Bytes, data: Bytes): Bytes {
  if (data.length < 16 || data.length % 8) throw new Error("key wrap needs a multiple of 8 bytes, at least 16")
  const n = data.length / 8
  let a = A6.slice()
  const r = Array.from({ length: n }, (_, i) => data.slice(8 * i, 8 * i + 8))
  for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) {
    const b = aesBlock([...a, ...r[i]], kek)
    const t = n * j + i + 1
    a = b.slice(0, 8).map((x, k) => (k === 7 ? x ^ (t & 255) : k === 6 ? x ^ ((t >> 8) & 255) : x))
    r[i] = b.slice(8)
  }
  return [...a, ...r.flat()]
}
/** Returns null when the 8-byte check value does not come out as A6A6A6A6A6A6A6A6: wrong key, or the data was changed. */
export function unwrap(kek: Bytes, wrapped: Bytes): Bytes | null {
  if (wrapped.length < 24 || wrapped.length % 8) return null // an empty or ragged input must never "unwrap"
  const n = wrapped.length / 8 - 1
  let a = wrapped.slice(0, 8)
  const r = Array.from({ length: n }, (_, i) => wrapped.slice(8 * (i + 1), 8 * (i + 2)))
  for (let j = 5; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
    const t = n * j + i + 1
    const x = a.map((v, k) => (k === 7 ? v ^ (t & 255) : k === 6 ? v ^ ((t >> 8) & 255) : v))
    const b = decryptBlock([...x, ...r[i]], kek)
    a = b.slice(0, 8)
    r[i] = b.slice(8)
  }
  return a.every((v) => v === 0xa6) ? r.flat() : null
}

/** What goes inside the wrap: the content key, then the last day the license allows, as 8 bytes. */
export const payload = (contentKey: string, endsDay: number): Bytes => [...fromHex(contentKey), ...be8(endsDay)]

export type License = { keyId: string; wrapped: string }
export type Request = { user: string; device: string; keyId: string }
export type Issued = { ok: true; license: License } | { ok: false; reason: string }

/** The license server: check who is asking, then wrap the content key for that device. */
export function issue(req: Request): Issued {
  if (!(ENTITLEMENTS[req.user] ?? []).includes(req.keyId)) return { ok: false, reason: "not entitled: " + req.user + " has not paid for this film" }
  const dk = DEVICES[req.device]
  if (!dk) return { ok: false, reason: "unknown device: " + req.device + " is not registered" }
  return { ok: true, license: { keyId: req.keyId, wrapped: toHex(wrap(fromHex(dk), payload(CONTENT_KEY, RENTAL_ENDS))) } }
}

export type Opened = { ok: true; key: string } | { ok: false; reason: string }
/** The CDM: holds the device key, unwraps the license, enforces the rules. The player never sees the content key. */
export function cdmOpen(deviceKey: string, license: License, today: number): Opened {
  const p = unwrap(fromHex(deviceKey), fromHex(license.wrapped))
  if (!p) return { ok: false, reason: "unwrap failed: this license was not made for this device" }
  const ends = p.slice(16).reduce((v, b) => v * 256 + b, 0)
  if (today > ends) return { ok: false, reason: "license expired: it ended on day " + ends + " and today is day " + today }
  return { ok: true, key: toHex(p.slice(0, 16)) }
}

export const encryptFilm = (text: string, contentKey = CONTENT_KEY): string => toHex(ctrCrypt(fromHex(contentKey), fromHex(IV), fromText(text)))
export const decryptFilm = (cipherHex: string, contentKey: string): Bytes => ctrCrypt(fromHex(contentKey), fromHex(IV), fromHex(cipherHex))
export const FILM_CT = encryptFilm(FILM)

/** Show bytes as text, with a dot for anything that is not a printable character. */
export const printable = (b: Bytes) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "·")).join("")

export type Stage = "find" | "ask" | "check" | "wrap" | "unwrap" | "decrypt" | "show"
export type Scenario = { id: string; name: string; user: string; device: string; asDevice?: string; today: number; blurb: string }
export const SCENARIOS: Scenario[] = [
  { id: "ok", name: "Alice, on her phone, on day 3", user: "alice", device: "alice-phone", today: 3, blurb: "She paid, her phone is registered, and the rental is running." },
  { id: "stranger", name: "Mallory asks, and she has not paid", user: "mallory", device: "alice-phone", today: 3, blurb: "Someone with the file, the key ID and a registered device, but no purchase." },
  { id: "unknown", name: "Alice, on a laptop the service has never seen", user: "alice", device: "old-laptop", today: 3, blurb: "She paid, but the server cannot wrap a key for a device it does not know." },
  { id: "copied", name: "Alice's license is copied to Bob's TV", user: "alice", device: "alice-phone", asDevice: "bob-tv", today: 3, blurb: "The license is real, but it was made for her phone. Bob's TV tries to open it." },
  { id: "late", name: "Alice, on her phone, on day 9", user: "alice", device: "alice-phone", today: 9, blurb: "The rental ended on day 7." },
]
export type Step = { stage: Stage; ok: boolean; text: string }
export type Run = { steps: Step[]; played: string | null }

/** Run the whole loop for one scenario, the way the lesson's toy does. */
export function run(s: Scenario): Run {
  const steps: Step[] = [{ stage: "find", ok: true, text: "The player reads the key ID " + KEY_ID.slice(0, 8) + "… from the file. It has no key for it." }]
  steps.push({ stage: "ask", ok: true, text: s.user + " on " + s.device + " asks license.example.com for key ID " + KEY_ID.slice(0, 8) + "…" })
  const got = issue({ user: s.user, device: s.device, keyId: KEY_ID })
  if (!got.ok) {
    steps.push({ stage: "check", ok: false, text: "The server refuses: " + got.reason + "." })
    return { steps, played: null }
  }
  steps.push({ stage: "check", ok: true, text: s.user + " is entitled and " + s.device + " is registered." })
  steps.push({ stage: "wrap", ok: true, text: "The server wraps the content key and the end day for " + s.device + ": " + got.license.wrapped.slice(0, 16) + "… (" + got.license.wrapped.length / 2 + " bytes)." })
  const who = s.asDevice ?? s.device
  const opened = cdmOpen(DEVICES[who], got.license, s.today)
  if (!opened.ok) {
    steps.push({ stage: "unwrap", ok: false, text: "The CDM on " + who + " refuses: " + opened.reason + "." })
    return { steps, played: null }
  }
  steps.push({ stage: "unwrap", ok: true, text: "The CDM on " + who + " unwraps the license and keeps the content key inside itself." })
  const frame = printable(decryptFilm(FILM_CT, opened.key))
  steps.push({ stage: "decrypt", ok: true, text: "The CDM decrypts the film with that key." })
  steps.push({ stage: "show", ok: true, text: "The screen shows: " + frame })
  return { steps, played: frame }
}

export type Holds = { file: boolean; license: boolean; deviceKey: boolean; camera: boolean }
export type Attempt = { got: string; how: string; full: boolean }
/** What a person with these things can do. Each branch really runs the toy. */
export function attempt(h: Holds): Attempt {
  if (!h.file && !h.camera) return { got: "nothing", how: "There is no film to look at.", full: false }
  const lic = issue({ user: "alice", device: "alice-phone", keyId: KEY_ID })
  if (h.file && h.license && h.deviceKey && lic.ok) {
    const key = unwrap(fromHex(DEVICES["alice-phone"]), fromHex(lic.license.wrapped))!
    return { got: printable(decryptFilm(FILM_CT, toHex(key.slice(0, 16)))), how: "The device key opens the license, and the content key opens the file. Every copy of the film from now on is as good as the original.", full: true }
  }
  if (h.file && h.license) {
    const lic2 = lic.ok ? fromHex(lic.license.wrapped) : []
    const guess = unwrap(fromHex(DEVICES["bob-tv"]), lic2)
    return { got: guess ? "?" : "nothing", how: "The license is 32 bytes of noise without the device key, and a wrong key fails the 8-byte check (tried Bob's TV key: " + (guess ? "opened" : "refused") + "). Guessing a 128-bit key means trying about 3.4 × 10³⁸ keys, a number with 39 digits.", full: false }
  }
  if (h.file) {
    const wrong = printable(decryptFilm(FILM_CT, toHex(fromHex(CONTENT_KEY).map((b, i) => (i === 15 ? b ^ 1 : b)))))
    return { got: wrong, how: "Counter mode never refuses a wrong key: it just gives noise. This is what a key one bit away produces.", full: false }
  }
  return { got: FILM, how: "The camera sees what the screen shows, so the film is copied without any key, at the quality of the screen and the camera.", full: false }
}

/** Two frames locked with the same key AND the same IV: XOR of the two locked frames equals XOR of the two clear frames. */
export function reuseDemo() {
  const xorHex = (a: Bytes, b: Bytes) => toHex(a.map((x, i) => x ^ b[i]))
  const one = fromText("Lighthouse, frame 1"), two = fromText("Lighthouse, frame 2")
  const c1 = ctrCrypt(fromHex(CONTENT_KEY), fromHex(IV), one), c2 = ctrCrypt(fromHex(CONTENT_KEY), fromHex(IV), two)
  return { clear: xorHex(one, two), locked: xorHex(c1, c2) }
}
