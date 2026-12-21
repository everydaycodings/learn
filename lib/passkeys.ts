// Passkeys (WebAuthn): the bytes of one login, built and checked the way the standard says.
// Every number in the passkeys lesson comes from here. Signing is real ECDSA on P-256 (lib/signatures.ts, RFC 6979 nonces), the hash is lib/sha256.ts.
// Checked in lib/__checks__/passkeys.check.ts against RFC 6979 A.2.5 (the P-256 test key), RFC 4648 (base64url) and node:crypto's own ECDSA verifier.
import { P256, mul, type Point } from "./ecc.ts"
import { ecdsaSignDet, ecdsaVerify } from "./signatures.ts"
import { sha256, fromText, fromHex, toHex, type Bytes } from "./sha256.ts"

export { fromText, fromHex, toHex, sha256 }
export type { Bytes }

// ---- The running example: Alice at shop.example, and a lookalike with a zero for the o ----
export const RP_ID = "shop.example" // the relying party's ID: the site's domain name
export const ORIGIN = "https://shop.example"
export const FAKE_RP = "sh0p.example"
export const FAKE_ORIGIN = "https://sh0p.example"
/** RFC 6979 A.2.5: the P-256 test key, used as Alice's passkey for shop.example. A real one is made inside the device and never leaves it. */
export const ALICE_D = 0xc9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721n
/** Someone else's key, for "the wrong key". */
export const MALLORY_D = 1234567890123456789012345678901234567890n
export const keyPoint = (d: bigint): NonNullable<Point> => mul(P256, d, P256.g)!
/** The uncompressed form of a public key: 04, then x and y, 32 bytes each. 65 bytes. */
export const pubBytes = (d: bigint): Bytes => { const q = keyPoint(d); return [4, ...fromHex(q.x.toString(16).padStart(64, "0")), ...fromHex(q.y.toString(16).padStart(64, "0"))] }
export const ALICE_PUB = pubBytes(ALICE_D)

export const STORED_COUNTER = 7 // what the server saw at Alice's last login
export const NEW_COUNTER = 8
export const NOW = 1000 // seconds on the server's clock, for the freshness checks
export const CHALLENGE_LIFE = 120 // a challenge is good for two minutes

/** A challenge is 32 random bytes in real life. These are fixed, taken from a hash of a label, so every listing can embed them. */
export const challengeFor = (label: string): Bytes => sha256(fromText(label))
export const CHALLENGE = challengeFor("shop.example login challenge 2")
export const OLD_CHALLENGE = challengeFor("shop.example login challenge 1")
export const CREDENTIAL_ID: Bytes = sha256(fromText("alice credential at shop.example")).slice(0, 16)
/** 64 bytes, the size WebAuthn recommends, random-looking and with no name or email in it. A real one is 64 random bytes. */
export const USER_HANDLE: Bytes = [...sha256(fromText("account number 4711, part 1")), ...sha256(fromText("account number 4711, part 2"))]

// ---- Encodings ----
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
/** base64url without padding (RFC 4648 section 5): three bytes become four characters. */
export function b64url(b: Bytes): string {
  let out = ""
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0)
    const chars = [n >> 18, (n >> 12) & 63, (n >> 6) & 63, n & 63].map((v) => B64[v])
    out += chars.slice(0, b.length - i >= 3 ? 4 : b.length - i + 1).join("")
  }
  return out
}

// ---- authenticatorData: rpIdHash (32) | flags (1) | signCount (4, big-endian) ----
export const UP = 0x01, UV = 0x04, BE = 0x08, BS = 0x10, AT = 0x40, ED = 0x80
export const FLAGS_ALL = UP | UV | BE | BS // 0x1d: present, verified, synced-capable, synced
export const rpIdHash = (rp: string): Bytes => sha256(fromText(rp))
export const counterBytes = (n: number): Bytes => [Math.floor(n / 2 ** 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]
export const authData = (rp: string, flags: number, counter: number): Bytes => [...rpIdHash(rp), flags, ...counterBytes(counter)]
export const readFlags = (f: number) => ({ up: !!(f & UP), uv: !!(f & UV), be: !!(f & BE), bs: !!(f & BS) })
/** The counter, or -1 when the data is shorter than 37 bytes. */
export const readCounter = (a: Bytes): number => (a.length < 37 ? -1 : ((a[33] * 256 + a[34]) * 256 + a[35]) * 256 + a[36])

// ---- clientDataJSON, and what is really signed ----
export const clientData = (type: string, challenge: Bytes, origin: string, crossOrigin = false) =>
  JSON.stringify({ type, challenge: b64url(challenge), origin, crossOrigin })
/** authenticatorData followed by the SHA-256 of clientDataJSON. The signature covers these bytes, nothing else. */
export const signedBytes = (a: Bytes, cdj: string): Bytes => [...a, ...sha256(fromText(cdj))]

// ---- DER, the wrapper ECDSA signatures travel in ----
const derInt = (v: bigint): Bytes => {
  let h = v.toString(16); if (h.length % 2) h = "0" + h
  const b = fromHex(h)
  return [2, ...(b[0] & 0x80 ? [b.length + 1, 0] : [b.length]), ...b]
}
export function derSignature(r: bigint, s: bigint): Bytes {
  const body = [...derInt(r), ...derInt(s)]
  return [0x30, body.length, ...body]
}
/** A strict reader: exactly SEQUENCE { INTEGER r, INTEGER s }, nothing before, between or after. Null when malformed. */
export function parseDer(b: Bytes): { r: bigint; s: bigint } | null {
  if (b.length < 8 || b[0] !== 0x30 || b[1] !== b.length - 2 || b[1] > 127) return null
  let i = 2
  const ints: bigint[] = []
  for (let k = 0; k < 2; k++) {
    if (b[i] !== 2 || i + 1 >= b.length) return null
    const len = b[i + 1]
    if (len === 0 || len > 33 || i + 2 + len > b.length) return null
    const v = b.slice(i + 2, i + 2 + len)
    if ((v[0] & 0x80) || (v.length > 1 && v[0] === 0 && !(v[1] & 0x80))) return null // negative, or not the shortest form
    ints.push(BigInt("0x" + toHex(v)))
    i += 2 + len
  }
  return i === b.length ? { r: ints[0], s: ints[1] } : null
}

// ---- One assertion: what the device sends back at login ----
export type Assertion = { clientDataJSON: string; authData: Bytes; signature: Bytes }
export type AssertionOpts = { rp?: string; origin?: string; challenge?: Bytes; flags?: number; counter?: number; d?: bigint; type?: string; crossOrigin?: boolean }
export function makeAssertion(o: AssertionOpts = {}): Assertion {
  const cdj = clientData(o.type ?? "webauthn.get", o.challenge ?? CHALLENGE, o.origin ?? ORIGIN, o.crossOrigin ?? false)
  const ad = authData(o.rp ?? RP_ID, o.flags ?? FLAGS_ALL, o.counter ?? NEW_COUNTER)
  const sg = ecdsaSignDet(P256, o.d ?? ALICE_D, sha256(signedBytes(ad, cdj)))
  return { clientDataJSON: cdj, authData: ad, signature: derSignature(sg.r, sg.s) }
}

// ---- The server's side ----
export type Stored = { credentialId: Bytes; publicKey: Bytes; counter: number; userHandle: Bytes }
export type Expect = { rpId: string; origins: string[]; challenge: Bytes; requireUV: boolean }
export const RECORD: Stored = { credentialId: CREDENTIAL_ID, publicKey: ALICE_PUB, counter: STORED_COUNTER, userHandle: USER_HANDLE }
export const EXPECT: Expect = { rpId: RP_ID, origins: [ORIGIN], challenge: CHALLENGE, requireUV: true }

export type CheckId = "format" | "type" | "challenge" | "origin" | "crossOrigin" | "rpIdHash" | "up" | "uv" | "backup" | "signature" | "counter"
export type Check = { id: CheckId; ok: boolean; detail: string }
export const REASON: Record<CheckId, string> = {
  format: "authenticator data too short or client data not JSON",
  type: "wrong type",
  challenge: "wrong challenge",
  origin: "origin not allowed",
  crossOrigin: "cross-origin use not expected",
  rpIdHash: "rpIdHash is for another site",
  up: "user not present",
  uv: "user not verified",
  backup: "backup flags impossible",
  signature: "bad signature",
  counter: "counter did not go up",
}
const pub = (b: Bytes): Point => (b.length === 65 && b[0] === 4 ? { x: BigInt("0x" + toHex(b.slice(1, 33))), y: BigInt("0x" + toHex(b.slice(33))) } : null)
const same = (a: Bytes, b: Bytes) => a.length === b.length && a.every((v, i) => v === b[i])

/** Every check of WebAuthn section 7.2 that a server can do with these bytes, in the standard's order. Checks that need data that is missing fail with a note. */
export function checkAssertion(rec: Stored, ex: Expect, a: Assertion): Check[] {
  const out: Check[] = []
  const add = (id: CheckId, ok: boolean, detail: string) => out.push({ id, ok, detail })
  let c: Record<string, unknown> | null = null
  try { const j: unknown = JSON.parse(a.clientDataJSON); c = j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null } catch { c = null }
  const short = a.authData.length < 37
  add("format", !!c && !short, short ? `authenticator data is ${a.authData.length} bytes, 37 are needed` : c ? "37 bytes and JSON" : "client data is not JSON")
  if (!c || short) return out
  const flags = a.authData[32]
  add("type", c.type === "webauthn.get", `"${String(c.type)}"`)
  add("challenge", c.challenge === b64url(ex.challenge), c.challenge === b64url(ex.challenge) ? "the one we issued" : "not the one we issued")
  add("origin", typeof c.origin === "string" && ex.origins.includes(c.origin), String(c.origin))
  add("crossOrigin", c.crossOrigin !== true, c.crossOrigin === true ? "true" : "not set or false")
  add("rpIdHash", same(a.authData.slice(0, 32), rpIdHash(ex.rpId)), same(a.authData.slice(0, 32), rpIdHash(ex.rpId)) ? `SHA-256 of ${ex.rpId}` : "a different site's hash")
  add("up", !!(flags & UP), flags & UP ? "UP is 1" : "UP is 0")
  add("uv", !ex.requireUV || !!(flags & UV), flags & UV ? "UV is 1" : ex.requireUV ? "UV is 0 and we require it" : "UV is 0, not required")
  add("backup", !(flags & BS) || !!(flags & BE), flags & BS && !(flags & BE) ? "BS is 1 but BE is 0" : "BS only when BE")
  const sig = parseDer(a.signature)
  const Q = pub(rec.publicKey)
  const ok = !!sig && !!Q && ecdsaVerify(P256, Q!, sha256(signedBytes(a.authData, a.clientDataJSON)), sig)
  add("signature", ok, !sig ? "signature is not valid DER" : ok ? "valid for the stored key" : "does not match the stored key")
  const n = readCounter(a.authData)
  const cok = n === 0 && rec.counter === 0 ? true : n > rec.counter
  add("counter", cok, n === 0 && rec.counter === 0 ? "0 and 0: this device keeps no count" : `${n} against stored ${rec.counter}`)
  return out
}
export const verdict = (cs: Check[]) => { const f = cs.find((x) => !x.ok); return f ? `rejected: ${REASON[f.id]}` : "accepted" }

// ---- Challenges: random, single use, bound to the session, expiring ----
export type Issued = { challenge: string; session: string; expires: number; used: boolean }
export type ChallengeState = "ok" | "wrong" | "other session" | "used" | "expired"
export function challengeState(i: Issued, submitted: string, session: string, now: number): ChallengeState {
  if (submitted !== i.challenge) return "wrong"
  if (session !== i.session) return "other session"
  if (i.used) return "used"
  if (now >= i.expires) return "expired"
  return "ok"
}

// ---- The lab: play a login, change one thing ----
export type Scenario = { id: string; label: string; what: string; password: string; make: () => Assertion }
const edit = (a: Assertion): Assertion => ({ ...a, clientDataJSON: a.clientDataJSON.replace(FAKE_ORIGIN, ORIGIN) })
export const SCENARIOS: Scenario[] = [
  { id: "none", label: "Nothing changed", what: "The real login: Alice's device signs the real challenge for shop.example.", password: "The password is typed and sent. Accepted.", make: () => makeAssertion() },
  { id: "origin", label: "Origin: she is on sh0p.example", what: "The page that asked is the lookalike, so the browser writes its address into the signed data. (A real browser would also refuse to ask for shop.example from here. This shows the server's own check.)", password: "She types the password into the lookalike, which now holds it and can log in at shop.example.", make: () => makeAssertion({ origin: FAKE_ORIGIN }) },
  { id: "edit", label: "Origin rewritten after signing", what: "The lookalike takes the assertion made for sh0p.example and swaps the origin back to shop.example. The origin check now passes.", password: "Nothing to rewrite: the stolen password already works.", make: () => edit(makeAssertion({ origin: FAKE_ORIGIN })) },
  { id: "rpid", label: "RP ID: the hash is for sh0p.example", what: "The device signed for another site's ID, so the first 32 bytes are the hash of sh0p.example.", password: "A password has no site ID inside it. The same password works anywhere it is sent.", make: () => makeAssertion({ rp: FAKE_RP }) },
  { id: "challenge", label: "Challenge: an old one is replayed", what: "A recording of an earlier login, signed over the challenge from last time.", password: "A recorded password is as good as a new one. Accepted.", make: () => makeAssertion({ challenge: OLD_CHALLENGE }) },
  { id: "up", label: "Flag: no user presence", what: "The UP bit is 0: nobody touched the device for this signature.", password: "A password has no such flag. A script can send it.", make: () => makeAssertion({ flags: FLAGS_ALL & ~UP }) },
  { id: "uv", label: "Flag: user not verified", what: "The UV bit is 0: the device was touched, but no fingerprint or PIN was checked. This site requires one.", password: "Nothing checks who is typing.", make: () => makeAssertion({ flags: FLAGS_ALL & ~UV }) },
  { id: "key", label: "Key: signed with another key", what: "The signature was made with a key that is not the one stored for Alice.", password: "Any guess of the password is just another try. Accepted if it is right.", make: () => makeAssertion({ d: MALLORY_D }) },
  { id: "counter", label: "Counter: it did not go up", what: `The counter is ${STORED_COUNTER}, the same as the stored one, as if an old assertion were sent again or the key were cloned.`, password: "Passwords have no counter, so a copy cannot be spotted.", make: () => makeAssertion({ counter: STORED_COUNTER }) },
]
const cache = new Map<string, { a: Assertion; checks: Check[] }>()
export function play(id: string) {
  let r = cache.get(id)
  if (!r) { const a = SCENARIOS.find((s) => s.id === id)!.make(); r = { a, checks: checkAssertion(RECORD, EXPECT, a) }; cache.set(id, r) }
  return r
}
