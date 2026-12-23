// Passkeys in a real app: the server's side of the two WebAuthn ceremonies (WebAuthn Level 3, sections 7.1 and 7.2), with alice at example.com.
// Every number in the lesson comes from here. The signature maths and the byte layouts are lib/passkeys.ts (checked there); this file adds the app:
// registration options and their checks, the credential record, the single-use challenge table, discoverable lookup, the counter policy and recovery.
// Checked in lib/__checks__/passkeyapp.check.ts, against the W3C test vector 16.2 (ES256, no attestation) and node:crypto's own ECDSA verifier.
import { P256, type Point } from "./ecc.ts"
import { ecdsaSignDet, ecdsaVerify } from "./signatures.ts"
import {
  UP, UV, BE, BS, AT, b64url, challengeFor, clientData, counterBytes, derSignature, fromHex, fromText, parseDer, pubBytes, readCounter, rpIdHash, sha256, signedBytes, toHex,
  type Bytes,
} from "./passkeys.ts"
import { SUFFIXES } from "./csrf.ts"

export { UP, UV, BE, BS, AT, b64url, fromHex, fromText, toHex, sha256, rpIdHash, readCounter, parseDer, derSignature, signedBytes }
export type { Bytes }

// ---- The running example ----
export const RP_ID = "example.com" // the relying party ID: a domain, no scheme, no port
export const RP_NAME = "Example"
export const ORIGIN = "https://login.example.com" // the page where Alice signs in
export const APP_ORIGIN = "https://app.example.com" // same RP ID, but not on our list of origins
export const EVIL_ORIGIN = "https://login.example.com.evil.test" // starts with our origin's text
export const EVIL_RP = "evil.test"
export const ORIGINS = [ORIGIN]
export const T0 = 1000 // seconds on the server's clock when the challenges were issued
export const LIFE = 120 // a challenge is good for two minutes
export const ARRIVES = 1012 // when Alice's answer comes back

/** A user handle: 64 bytes that mean nothing to anyone but us. Real ones are random; these come from a hash of a label so every listing can embed them. */
export const handleFor = (label: string): Bytes => [...sha256(fromText(label + " part 1")), ...sha256(fromText(label + " part 2"))]
export const ALICE_HANDLE = handleFor("example.com account of alice")
export const BOB_HANDLE = handleFor("example.com account of bob")
const idFor = (label: string): Bytes => sha256(fromText(label)).slice(0, 16)
export const LAPTOP_ID = idFor("alice laptop passkey at example.com")
export const PHONE_ID = idFor("alice phone passkey at example.com")
export const BOB_ID = idFor("bob passkey at example.com")
/** RFC 6979 A.2.5's P-256 test key stands in for the key inside Alice's laptop. A real one is made on the device and never leaves it. */
export const LAPTOP_D = 0xc9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721n
export const PHONE_D = BigInt("0x" + toHex(sha256(fromText("alice phone key, a test value"))))
export const BOB_D = BigInt("0x" + toHex(sha256(fromText("bob key, a test value"))))
export const LAPTOP_PUB = pubBytes(LAPTOP_D)
export const PHONE_PUB = pubBytes(PHONE_D)
export const BOB_PUB = pubBytes(BOB_D)
export const challenge = (n: number): Bytes => challengeFor(`example.com sign-in challenge ${n}`)
export const REG_CHALLENGE = challengeFor("example.com registration challenge 1")
export const REG_CHALLENGE_2 = challengeFor("example.com registration challenge 2")

// ---- Which origins may use a passkey: the RP ID rule ----
/** The RP ID must equal the page's host or be a domain suffix of it, and must not be a public suffix such as com. Matching is by whole labels. */
export function rpIdAllows(rpId: string, host: string): boolean {
  if (!rpId || SUFFIXES.includes(rpId)) return false
  return host === rpId || host.endsWith("." + rpId)
}

// ---- Registration: the options the server sends ----
export type Options = {
  challenge: string
  rp: { id: string; name: string }
  user: { id: string; name: string; displayName: string }
  pubKeyCredParams: { type: "public-key"; alg: number }[]
  excludeCredentials: { type: "public-key"; id: string; transports: string[] }[]
  authenticatorSelection: { residentKey: string; userVerification: string }
  attestation: string
}
export function registrationOptions(challengeBytes: Bytes, handle: Bytes, existing: Cred[]): Options {
  return {
    challenge: b64url(challengeBytes),
    rp: { id: RP_ID, name: RP_NAME },
    user: { id: b64url(handle), name: "alice@example.com", displayName: "Alice" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], // ES256, then RS256
    excludeCredentials: existing.map((c) => ({ type: "public-key", id: b64url(c.id), transports: c.transports })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    attestation: "none",
  }
}

// ---- The credential public key: a COSE key (RFC 9052) in the one layout ES256 uses ----
/** a5 = map of 5; 1:2 = key type EC2; 3:alg (-7 is 26); -1:1 = curve P-256; -2: x (32 bytes); -3: y (32 bytes). 77 bytes. */
export const coseKey = (pub: Bytes, alg = -7): Bytes =>
  [0xa5, 0x01, 0x02, 0x03, 0x20 + (-1 - alg), 0x20, 0x01, 0x21, 0x58, 0x20, ...pub.slice(1, 33), 0x22, 0x58, 0x20, ...pub.slice(33, 65)]
/** A strict reader for exactly that layout. A real server uses a CBOR library; this refuses anything else. */
export function parseCose(b: Bytes): { alg: number; pub: Bytes } | null {
  const fixed = [[0, 0xa5], [1, 1], [2, 2], [3, 3], [5, 0x20], [6, 1], [7, 0x21], [8, 0x58], [9, 0x20], [42, 0x22], [43, 0x58], [44, 0x20]]
  if (b.length !== 77 || fixed.some(([i, v]) => b[i] !== v) || b[4] < 0x20 || b[4] > 0x37) return null
  return { alg: -1 - (b[4] - 0x20), pub: [4, ...b.slice(10, 42), ...b.slice(45, 77)] }
}

// ---- authenticatorData with attested credential data (registration) ----
export const ZERO_AAGUID: Bytes = new Array(16).fill(0)
export function regAuthData(rp: string, flags: number, counter: number, credId: Bytes, cose: Bytes): Bytes {
  return [...rpIdHash(rp), flags, ...counterBytes(counter), ...ZERO_AAGUID, (credId.length >> 8) & 255, credId.length & 255, ...credId, ...cose]
}
export type Attested = { rpIdHash: Bytes; flags: number; counter: number; credId: Bytes; cose: Bytes }
/** Reads authenticatorData at registration. Null when it is too short or the lengths do not add up. */
export function readRegAuthData(a: Bytes): Attested | null {
  if (a.length < 55 || !(a[32] & AT)) return null
  const n = a[53] * 256 + a[54]
  if (a.length < 55 + n + 77) return null
  return { rpIdHash: a.slice(0, 32), flags: a[32], counter: readCounter(a), credId: a.slice(55, 55 + n), cose: a.slice(55 + n) }
}

// ---- The store ----
export type Cred = { name: string; id: Bytes; pub: Bytes; counter: number; be: boolean; bs: boolean; uv: boolean; transports: string[] }
export type Account = { name: string; handle: Bytes; creds: Cred[]; recovery: string[] } // recovery: hex SHA-256 of each unused code
export type Chal = { value: string; session: string; expires: number; used: boolean }
export type Db = { accounts: Account[]; challenges: Chal[] }
const same = (a: Bytes, b: Bytes) => a.length === b.length && a.every((v, i) => v === b[i])
const laptop = (counter: number): Cred => ({ name: "Alice's laptop", id: LAPTOP_ID, pub: LAPTOP_PUB, counter, be: false, bs: false, uv: true, transports: ["internal"] })
const phone: Cred = { name: "Alice's phone", id: PHONE_ID, pub: PHONE_PUB, counter: 0, be: true, bs: true, uv: true, transports: ["internal", "hybrid"] }
/** The server before a sign-in: Alice has a laptop key (counter 7, device-bound) and a synced phone passkey (counter 0). Challenges 1 to 3 were issued for sessions s1 to s3. */
export function freshDb(laptopCounter = 7): Db {
  return {
    accounts: [
      { name: "alice", handle: ALICE_HANDLE, creds: [laptop(laptopCounter), { ...phone }], recovery: [] },
      { name: "bob", handle: BOB_HANDLE, creds: [{ name: "Bob's laptop", id: BOB_ID, pub: BOB_PUB, counter: 3, be: false, bs: false, uv: true, transports: ["internal"] }], recovery: [] },
    ],
    challenges: [1, 2, 3].map((n) => ({ value: b64url(challenge(n)), session: "s" + n, expires: T0 + LIFE, used: false })),
  }
}

// ---- Checks, shown one line each ----
export type Line = { name: string; ok: boolean; detail: string }
export const fmt = (l: Line) => `  ${l.name.padEnd(12)} ${l.ok ? "ok  " : "FAIL"} ${l.detail}`
const parseJson = (s: string): Record<string, unknown> | null => {
  try { const j: unknown = JSON.parse(s); return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null } catch { return null }
}
const pointOf = (b: Bytes): Point => (b.length === 65 && b[0] === 4 ? { x: BigInt("0x" + toHex(b.slice(1, 33))), y: BigInt("0x" + toHex(b.slice(33))) } : null)
export const verifySig = (pub: Bytes, signed: Bytes, sigDer: Bytes): boolean => {
  const sig = parseDer(sigDer), Q = pointOf(pub)
  return !!sig && !!Q && ecdsaVerify(P256, Q, sha256(signed), sig)
}
export type CounterKind = "keeps none" | "advanced" | "went back"
/** Both zero: the passkey keeps no count (many synced ones). Higher: normal. Otherwise a signal, not proof (WebAuthn 6.1.1 and 7.2). */
export function counterSignal(stored: number, got: number): CounterKind {
  if (stored === 0 && got === 0) return "keeps none"
  return got > stored ? "advanced" : "went back"
}

// ---- Registration: check the response, build the record ----
export type RegResponse = { clientDataJSON: string; authData: Bytes; transports: string[] }
export type RegCheck = { lines: Line[]; record: Cred | null }
export function checkRegistration(db: Db, session: string, now: number, r: RegResponse): RegCheck {
  const lines: Line[] = []
  const out = (): RegCheck => ({ lines, record: lines.every((l) => l.ok) ? record : null })
  let record: Cred | null = null
  const add = (name: string, ok: boolean, detail: string) => { lines.push({ name, ok, detail }); return ok }
  const c = parseJson(r.clientDataJSON)
  const a = readRegAuthData(r.authData)
  if (!add("format", !!c && !!a, !c ? "client data is not JSON" : !a ? "no attested credential data" : `${r.authData.length} bytes of authenticator data`)) return out()
  if (!add("type", c!.type === "webauthn.create", `"${String(c!.type)}"`)) return out()
  const ch = db.challenges.find((x) => x.value === c!.challenge)
  const state = !ch ? "not one we issued" : ch.session !== session ? "issued to another session" : ch.used ? "already used" : now >= ch.expires ? "expired" : "ok"
  if (ch && ch.session === session) ch.used = true
  if (!add("challenge", state === "ok", state === "ok" ? "issued by us, first use" : state)) return out()
  if (!add("origin", typeof c!.origin === "string" && ORIGINS.includes(c!.origin), String(c!.origin) + (ORIGINS.includes(String(c!.origin)) ? "" : " is not on our list"))) return out()
  if (!add("rpIdHash", same(a!.rpIdHash, rpIdHash(RP_ID)), same(a!.rpIdHash, rpIdHash(RP_ID)) ? `SHA-256 of ${RP_ID}` : "hash of another site")) return out()
  const f = a!.flags
  if (!add("user", !!(f & UP) && !!(f & UV), f & UP ? (f & UV ? "UP=1 UV=1" : "user not verified (UV=0)") : "user not present (UP=0)")) return out()
  if (!add("backup", !(f & BS) || !!(f & BE), f & BS && !(f & BE) ? "BS=1 but BE=0: impossible" : `BE=${f & BE ? 1 : 0} BS=${f & BS ? 1 : 0}`)) return out()
  const key = parseCose(a!.cose)
  if (!add("key", !!key && key.alg === -7, !key ? "not an ES256 key layout" : key.alg === -7 ? "ES256, P-256 point of 65 bytes" : `alg ${key.alg} is not one we asked for`)) return out()
  const known = db.accounts.some((x) => x.creds.some((k) => same(k.id, a!.credId)))
  if (!add("credential id", a!.credId.length <= 1023 && !known, a!.credId.length > 1023 ? "longer than 1023 bytes" : known ? "already registered" : `${a!.credId.length} bytes, new`)) return out()
  record = { name: "new passkey", id: a!.credId, pub: key!.pub, counter: a!.counter, be: !!(f & BE), bs: !!(f & BS), uv: !!(f & UV), transports: r.transports }
  return out()
}

// ---- Sign-in: check the assertion ----
export type Assertion = { credId: Bytes; userHandle: Bytes | null; clientDataJSON: string; authData: Bytes; signature: Bytes }
export type AssertOpts = {
  who?: "laptop" | "phone" | "bob"; challenge?: Bytes; origin?: string; rp?: string; flags?: number; counter?: number; type?: string
  handle?: Bytes | null; credId?: Bytes; signWith?: bigint
}
const WHO = { laptop: { id: LAPTOP_ID, d: LAPTOP_D, flags: UP | UV, handle: ALICE_HANDLE }, phone: { id: PHONE_ID, d: PHONE_D, flags: UP | UV | BE | BS, handle: ALICE_HANDLE }, bob: { id: BOB_ID, d: BOB_D, flags: UP | UV, handle: BOB_HANDLE } }
/** What a device sends back, really signed. The options let a lab change one thing. */
export function makeAssertion(o: AssertOpts = {}): Assertion {
  const w = WHO[o.who ?? "laptop"]
  const cdj = clientData(o.type ?? "webauthn.get", o.challenge ?? challenge(1), o.origin ?? ORIGIN)
  const ad = [...rpIdHash(o.rp ?? RP_ID), o.flags ?? w.flags, ...counterBytes(o.counter ?? 8)]
  const sg = ecdsaSignDet(P256, o.signWith ?? w.d, sha256(signedBytes(ad, cdj)))
  return { credId: o.credId ?? w.id, userHandle: o.handle === undefined ? w.handle : o.handle, clientDataJSON: cdj, authData: ad, signature: derSignature(sg.r, sg.s) }
}
export type SignIn = { lines: Line[]; verdict: string; flagged: boolean }
export const CHECK_NAMES = ["credential", "user handle", "type", "challenge", "origin", "rpIdHash", "flags", "signature", "counter"] as const
/** The checks of WebAuthn 7.2 for a user who is not named first (discoverable credentials). `skip` turns checks off, for the lab only. */
export function signIn(db: Db, session: string, now: number, a: Assertion, skip: string[] = []): SignIn {
  const lines: Line[] = []
  let flagged = false
  const done = (): SignIn => {
    const bad = lines.find((l) => !l.ok)
    return { lines, verdict: bad ? `rejected: ${bad.detail}` : flagged ? "accepted, flagged" : "accepted", flagged }
  }
  // returns false when the check failed, so the caller stops
  const step = (name: string, run: () => [boolean, string]): boolean => {
    const [ok, detail] = skip.includes(name) ? [true, "not checked"] : run()
    lines.push({ name, ok, detail })
    return ok
  }
  const found = db.accounts.flatMap((acc) => acc.creds.map((cred) => ({ acc, cred }))).find((x) => same(x.cred.id, a.credId))
  if (!step("credential", () => [!!found, found ? `found: ${found.cred.name}` : "unknown credential id"])) return done()
  const { acc, cred } = found!
  if (!step("user handle", () => {
    if (!a.userHandle) return [false, "no user handle in the response"]
    return same(a.userHandle, acc.handle) ? [true, `maps to ${acc.name}`] : [false, "handle does not match the credential's account"]
  })) return done()
  const c = parseJson(a.clientDataJSON)
  if (!c || a.authData.length < 37) { lines.push({ name: "format", ok: false, detail: "client data is not JSON or authenticator data is under 37 bytes" }); return done() }
  if (!step("type", () => [c.type === "webauthn.get", `"${String(c.type)}"`])) return done()
  if (!step("challenge", () => {
    const ch = db.challenges.find((x) => x.value === c.challenge)
    if (!ch) return [false, "not one we issued"]
    if (ch.session !== session) return [false, "issued to another session"]
    const age = now - (ch.expires - LIFE)
    const was = ch.used
    ch.used = true // burn it on first sight, even if a later check fails
    return was ? [false, "already used"] : now >= ch.expires ? [false, `expired (${age} s old, limit ${LIFE})`] : [true, `issued ${age} s ago, first use`]
  })) return done()
  if (!step("origin", () => [typeof c.origin === "string" && ORIGINS.includes(c.origin) && c.crossOrigin !== true, ORIGINS.includes(String(c.origin)) ? (c.crossOrigin === true ? "cross-origin use not expected" : String(c.origin)) : `${String(c.origin)} is not on our list`])) return done()
  const okHash = same(a.authData.slice(0, 32), rpIdHash(RP_ID))
  if (!step("rpIdHash", () => [okHash, okHash ? `SHA-256 of ${RP_ID}` : "hash of another site"])) return done()
  const f = a.authData[32]
  if (!step("flags", () => {
    const shown = `UP=${f & UP ? 1 : 0} UV=${f & UV ? 1 : 0} BE=${f & BE ? 1 : 0}`
    if (!(f & UP)) return [false, "user not present (UP=0)"]
    if (!(f & UV)) return [false, "user not verified (UV=0)"]
    if (f & BS && !(f & BE)) return [false, "BS=1 but BE=0: impossible"]
    if (!!(f & BE) !== cred.be) return [false, "BE differs from the stored value"]
    return [true, shown]
  })) return done()
  const signed = signedBytes(a.authData, a.clientDataJSON)
  if (!step("signature", () => { const g = verifySig(cred.pub, signed, a.signature); return [g, g ? `valid over ${signed.length} bytes` : "bad signature"] })) return done()
  const got = readCounter(a.authData)
  step("counter", () => {
    const k = counterSignal(cred.counter, got)
    if (k === "went back") flagged = true
    return [true, k === "keeps none" ? "0 and 0: this passkey keeps no count" : k === "advanced" ? `${cred.counter} -> ${got}` : `went back: stored ${cred.counter}, got ${got}; accepted and flagged`]
  })
  if (lines.every((l) => l.ok)) cred.counter = Math.max(cred.counter, got) // keep the highest value seen
  return done()
}

// ---- Recovery and removal ----
export const hashCode = (code: string): string => toHex(sha256(fromText(code)))
/** 80 random bits as 20 hex characters in groups of four. These are fixed examples. */
export const RECOVERY_CODES = ["4fa9-27cc-b8e1-0d35-96ab", "e03d-5b71-aa42-c8f6-1790"]
export function removeCheck(passkeys: number, hasRecovery: boolean): string {
  return passkeys - 1 >= 1 ? "ok" : hasRecovery ? "ok, but only a recovery code is left" : "refused: add another passkey first"
}
export function redeemRecovery(acc: Account, code: string): string {
  const h = hashCode(code.trim().toLowerCase())
  const i = acc.recovery.indexOf(h)
  if (i < 0) return "refused"
  acc.recovery.splice(i, 1) // each code works once
  return "accepted, code used up"
}
/** Backup flags in words. */
export function backupState(flags: number): string {
  if (flags & BS && !(flags & BE)) return "impossible"
  return flags & BE ? (flags & BS ? "synced" : "can sync, not yet") : "device-bound"
}

// ---- A sample registration, for figures and the lab ----
export type RegOpts = { rp?: string; flags?: number; type?: string; origin?: string; challenge?: Bytes; credId?: Bytes; cose?: Bytes; alreadyRegistered?: boolean }
export function sampleRegistration(o: RegOpts = {}): RegCheck {
  const db = freshDb()
  if (!o.alreadyRegistered) db.accounts[0].creds = []
  db.challenges.push({ value: b64url(REG_CHALLENGE), session: "r1", expires: T0 + LIFE, used: false })
  const r: RegResponse = {
    clientDataJSON: JSON.stringify({ type: o.type ?? "webauthn.create", challenge: b64url(o.challenge ?? REG_CHALLENGE), origin: o.origin ?? ORIGIN, crossOrigin: false }),
    authData: regAuthData(o.rp ?? RP_ID, o.flags ?? (UP | UV | AT), 0, o.credId ?? LAPTOP_ID, o.cose ?? coseKey(LAPTOP_PUB)),
    transports: ["internal"],
  }
  return checkRegistration(db, "r1", ARRIVES, r)
}

// ---- The lab: one change to a real sign-in, and a server whose checks can be switched off ----
export type Scenario = { id: string; label: string; what: string; run: (skip?: string[]) => SignIn }
const go = (o: AssertOpts, laptopCounter = 7, now = ARRIVES) => (skip: string[] = []) => signIn(freshDb(laptopCounter), "s1", now, makeAssertion(o), skip) // a new server for every run
export const SCENARIOS: Scenario[] = [
  { id: "none", label: "Nothing changed", what: "Alice signs in on her laptop. Every check should pass.", run: go({}) },
  {
    id: "replay", label: "The same answer sent twice", what: "Someone records Alice's answer from the network and sends it again after her real sign-in.",
    run: (skip = []) => { const db = freshDb(), a = makeAssertion(); signIn(db, "s1", ARRIVES, a, skip); return signIn(db, "s1", ARRIVES, a, skip) },
  },
  { id: "origin", label: "Origin is a lookalike", what: `The answer was made on ${EVIL_ORIGIN}, which starts with our own origin's text. (A real browser would also refuse to ask for example.com from there. This tests our own check.)`, run: go({ origin: EVIL_ORIGIN }) },
  { id: "app", label: "Origin is app.example.com", what: "Right RP ID, but a page that is not on our list of origins.", run: go({ origin: APP_ORIGIN }) },
  { id: "rp", label: "Signed for another RP ID", what: `The first 32 bytes are the hash of ${EVIL_RP}, not of ${RP_ID}. (A correct device never signs this for Alice's passkey, so this check is a second line of defence.)`, run: go({ rp: EVIL_RP }) },
  { id: "session", label: "A challenge issued to another sign-in page", what: "The challenge is one we issued, but to session s2, not to the browser that sent this answer.", run: go({ challenge: challenge(2) }) },
  { id: "old", label: "The challenge is 130 seconds old", what: `Challenges are good for ${LIFE} seconds. This answer arrives at second ${T0 + 130}, and the challenge was issued at second ${T0}.`, run: go({}, 7, T0 + 130) },
  { id: "handle", label: "Alice's passkey, Bob's user handle", what: "The credential id is Alice's laptop. The user handle in the answer is Bob's.", run: go({ handle: BOB_HANDLE }) },
  { id: "uv", label: "No fingerprint or PIN (UV = 0)", what: "The device only checked that someone was present. We required user verification.", run: go({ flags: UP }) },
  { id: "key", label: "Signed with another key", what: "The signature was made with a key that is not the one stored for Alice's laptop.", run: go({ signWith: BOB_D }) },
  { id: "counter", label: "The counter went back", what: "The laptop was last seen at counter 8. This answer says 3, as if the key had been copied.", run: go({ counter: 3 }, 8) },
]
