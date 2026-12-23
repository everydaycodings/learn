// Numbers and rules for the EME lesson: base64url, the W3C Clear Key license request and license, a Clear Key license server,
// and a small model of the MediaKeySession call order. Section numbers are from the W3C Encrypted Media Extensions
// Working Draft (26 November 2026; the latest Recommendation is 18 September 2017).
export const KID_HEX = "7c745cac571cf7d74128e25c83c9a84e" // made up for this course
export const KEY_HEX = "8a2f2a112c8b2bb32350df1dc6e93ae1" // made up for this course
export const KEYS: Record<string, string> = { [KID_HEX]: KEY_HEX }

export const hexToBytes = (h: string): number[] => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))
export const bytesToHex = (b: ArrayLike<number>): string => Array.from(b as ArrayLike<number>, (x) => x.toString(16).padStart(2, "0")).join("")

// RFC 4648 section 5: base64url. The alphabet swaps + and / for - and _. RFC 7515 appendix C and the EME text (9.1.7): no "=" padding.
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
export function b64urlEncode(bytes: ArrayLike<number>): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    const left = Math.min(3, bytes.length - i)
    for (let j = 0; j <= left; j++) out += ALPHA[(n >> (18 - 6 * j)) & 63]
  }
  return out
}
// Strict: only the 64 characters, no "=", and the text must be exactly what encoding the result gives back (so spare bits are zero).
export function b64urlDecode(s: string): number[] | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null
  const out: number[] = []
  let acc = 0
  let bits = 0
  for (const ch of s) {
    acc = (acc << 6) | ALPHA.indexOf(ch)
    bits += 6
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1 }
  }
  return b64urlEncode(out) === s ? out : null
}
export const KID_B64 = b64urlEncode(hexToBytes(KID_HEX))
export const KEY_B64 = b64urlEncode(hexToBytes(KEY_HEX))

export type SessionType = "temporary" | "persistent-license"
export const SESSION_TYPES: SessionType[] = ["temporary", "persistent-license"]
export type ServerError = "bad-json" | "bad-shape" | "bad-type" | "bad-kid" | "unknown-kid"
export const ERROR_TEXT: Record<ServerError, string> = {
  "bad-json": "the request is not valid JSON",
  "bad-shape": "the JSON is not an object with a non-empty list \"kids\" of strings and a string \"type\"",
  "bad-type": "\"type\" is not temporary or persistent-license",
  "bad-kid": "a key ID is not 16 bytes of base64url without padding",
  "unknown-kid": "no key is known for a key ID",
}

// 9.1.3: the license request is {"kids":[base64url...],"type":...}. The page forwards these bytes unchanged.
export function requestBody(kidsHex: string[], type: string): string {
  return JSON.stringify({ kids: kidsHex.map((k) => b64urlEncode(hexToBytes(k))), type })
}

export type Parsed = { ok: true; kids: string[]; type: SessionType } | { ok: false; error: ServerError }
export function parseRequest(text: string): Parsed {
  let v: unknown
  try { v = JSON.parse(text) } catch { return { ok: false, error: "bad-json" } }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return { ok: false, error: "bad-shape" }
  const o = v as Record<string, unknown>
  if (!Array.isArray(o.kids) || o.kids.length === 0 || o.kids.some((k) => typeof k !== "string") || typeof o.type !== "string") return { ok: false, error: "bad-shape" }
  if (!(SESSION_TYPES as string[]).includes(o.type)) return { ok: false, error: "bad-type" }
  const kids: string[] = []
  for (const k of o.kids as string[]) {
    const b = b64urlDecode(k)
    if (!b || b.length !== 16) return { ok: false, error: "bad-kid" }
    kids.push(bytesToHex(b))
  }
  return { ok: true, kids, type: o.type as SessionType }
}

// 9.1.4: the license is a JWK Set. RFC 7517 section 5 ("keys"), 4.1 ("kty"), 4.5 ("kid"); RFC 7518 section 6.1 and 6.4 ("oct" and "k").
// Member order follows the example in 9.1.4.1. All or nothing: one unknown key ID refuses the whole request.
export function makeLicense(text: string, store: Record<string, string> = KEYS): { ok: true; body: string } | { ok: false; error: ServerError } {
  const r = parseRequest(text)
  if (!r.ok) return r
  const keys = []
  for (const kid of r.kids) {
    if (!(kid in store)) return { ok: false, error: "unknown-kid" }
    keys.push({ kty: "oct", k: b64urlEncode(hexToBytes(store[kid])), kid: b64urlEncode(hexToBytes(kid)) })
  }
  return { ok: true, body: JSON.stringify({ keys, type: r.type }) }
}

// What the browser's Clear Key does with update(): 9.1.2 says the response is invalid unless it is a JWK Set with at least one
// valid JWK of a valid length (the key k is 16 bytes for AES-128). Only k has a length rule: a kid is any base64url text, and
// Chromium 148 accepted a 24 byte kid (observed in a test run). Returns the key IDs it would list in keyStatuses.
export function readLicense(text: string): { ok: true; kids: string[] } | { ok: false } {
  let v: unknown
  try { v = JSON.parse(text) } catch { return { ok: false } }
  const keys = (v as { keys?: unknown })?.keys
  if (!Array.isArray(keys) || keys.length === 0) return { ok: false }
  const kids: string[] = []
  for (const j of keys as Record<string, unknown>[]) {
    const kid = typeof j?.kid === "string" ? b64urlDecode(j.kid) : null
    const k = typeof j?.k === "string" ? b64urlDecode(j.k) : null
    if (j?.kty !== "oct" || !kid || kid.length === 0 || !k || k.length !== 16) return { ok: false }
    kids.push(bytesToHex(kid))
  }
  return { ok: true, kids }
}

// "keyids" initialization data (W3C Group Note, "keyids" Initialization Data Format, section 1): {"kids":[base64url...]}.
export function parseKeyIds(text: string): string[] | null {
  let v: unknown
  try { v = JSON.parse(text) } catch { return null }
  const kids = (v as { kids?: unknown })?.kids
  if (!Array.isArray(kids)) return null
  const out: string[] = []
  for (const k of kids) {
    const b = typeof k === "string" ? b64urlDecode(k) : null
    if (!b || b.length !== 16) return null
    out.push(bytesToHex(b))
  }
  return out
}

// A simplified requestMediaKeySystemAccess (3.2.2.2): the first candidate configuration the key system can satisfy wins.
// Simplified to the three members the lesson uses. The real algorithm also checks robustness, persistentState and more.
export type Capability = { contentType: string }
export type Config = { initDataTypes?: string[]; audioCapabilities?: Capability[]; videoCapabilities?: Capability[] }
export function pickConfig(configs: Config[], initTypes: string[], contentTypes: string[]): number {
  return configs.findIndex((c) => {
    const init = c.initDataTypes ?? []
    const aud = c.audioCapabilities ?? []
    const vid = c.videoCapabilities ?? []
    if (init.length > 0 && !init.some((t) => initTypes.includes(t))) return false
    if (aud.length === 0 && vid.length === 0) return false
    if (aud.length > 0 && !aud.some((a) => contentTypes.includes(a.contentType))) return false
    if (vid.length > 0 && !vid.some((a) => contentTypes.includes(a.contentType))) return false
    return true
  })
}

// The order of calls on one MediaKeySession (6.2): generateRequest once, update after it, close and remove only after it, nothing after close.
export type SessionState = { requested: boolean; closed: boolean; type: SessionType; statuses: Record<string, string> }
export type Call = "generateRequest" | "update" | "remove" | "close"
export type CallResult = { ok: boolean; error?: "InvalidStateError"; events: string[] }
export const newSession = (type: SessionType = "temporary"): SessionState => ({ requested: false, closed: false, type, statuses: {} })
export function callSession(s: SessionState, call: Call, license?: string): { state: SessionState; result: CallResult } {
  const bad = (): { state: SessionState; result: CallResult } => ({ state: s, result: { ok: false, error: "InvalidStateError", events: [] } })
  if (call === "generateRequest") {
    if (s.closed || s.requested) return bad()
    return { state: { ...s, requested: true }, result: { ok: true, events: ["message: license-request"] } }
  }
  if (call === "close") {
    if (s.closed) return { state: s, result: { ok: true, events: [] } }
    if (!s.requested) return bad()
    return { state: { ...s, closed: true }, result: { ok: true, events: [] } }
  }
  if (s.closed || !s.requested) return bad()
  if (call === "update") {
    const r = readLicense(license ?? "")
    if (!r.ok) return { state: s, result: { ok: false, events: [] } }
    const statuses = { ...s.statuses }
    for (const k of r.kids) statuses[k] = "usable"
    return { state: { ...s, statuses }, result: { ok: true, events: ["keystatuseschange"] } }
  }
  // remove (6.2): a temporary session ends with an empty key list; a persistent-license one marks each key released and sends a license-release message
  if (s.type === "temporary") return { state: { ...s, statuses: {} }, result: { ok: true, events: ["keystatuseschange"] } }
  const statuses = Object.fromEntries(Object.keys(s.statuses).map((k) => [k, "released"]))
  return { state: { ...s, statuses }, result: { ok: true, events: ["keystatuseschange", "message: license-release"] } }
}

// The call order a page makes, with the section that defines each call. Used by the figures.
export const FLOW = [
  { id: "access", who: "page", call: "navigator.requestMediaKeySystemAccess(\"org.w3.clearkey\", configs)", gives: "a MediaKeySystemAccess", sec: "3.2" },
  { id: "keys", who: "page", call: "access.createMediaKeys()", gives: "a MediaKeys object", sec: "4.2" },
  { id: "attach", who: "page", call: "video.setMediaKeys(mediaKeys)", gives: "the video can now use keys", sec: "7.2" },
  { id: "encrypted", who: "browser", call: "event: encrypted (initDataType, initData)", gives: "the key ID, from the media", sec: "7.3" },
  { id: "session", who: "page", call: "mediaKeys.createSession(\"temporary\")", gives: "a MediaKeySession", sec: "5.1" },
  { id: "request", who: "page", call: "session.generateRequest(initDataType, initData)", gives: "a license request", sec: "6.2" },
  { id: "message", who: "browser", call: "event: message (messageType, message)", gives: "the request bytes", sec: "6.4" },
  { id: "server", who: "server", call: "POST message to the license server", gives: "the license bytes", sec: "" },
  { id: "update", who: "page", call: "session.update(license)", gives: "the key reaches the CDM", sec: "6.2" },
  { id: "status", who: "browser", call: "event: keystatuseschange", gives: "keyStatuses says usable", sec: "6.3" },
] as const

// Requests the lab sends to the toy license server, each built or broken on purpose.
export const LAB_REQUESTS: { id: string; label: string; text: string }[] = [
  { id: "good", label: "A good request for the film's key", text: requestBody([KID_HEX], "temporary") },
  { id: "persistent", label: "A good request for a persistent-license session", text: requestBody([KID_HEX], "persistent-license") },
  { id: "json", label: "Not JSON (a trailing comma)", text: `{"kids":["${KID_B64}"],"type":"temporary",}` },
  { id: "shape", label: "kids is a string, not a list", text: `{"kids":"${KID_B64}","type":"temporary"}` },
  { id: "type", label: "type is \"permanent\"", text: `{"kids":["${KID_B64}"],"type":"permanent"}` },
  { id: "pad", label: "Key ID with = padding", text: `{"kids":["${KID_B64}=="],"type":"temporary"}` },
  { id: "unknown", label: "A key ID the server does not hold", text: requestBody(["00112233445566778899aabbccddeeff"], "temporary") },
  { id: "mixed", label: "The film's key ID and one the server does not hold", text: requestBody([KID_HEX, "00112233445566778899aabbccddeeff"], "temporary") },
]
