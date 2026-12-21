// JSON Web Tokens signed with HMAC-SHA-256 ("HS256"): RFC 7519 (the token), RFC 7515 (the signature format), RFC 8725 (best practice).
// Built on lib/hmac.ts. Bytes are lists of numbers 0..255. Everything the lesson shows about tokens comes from here.
// Checked in lib/__checks__/jwt.check.ts against the example in RFC 7515 Appendix A.1.
import { hmacSha256, fromText, toHex, fromHex, type Bytes } from "./hmac.ts"

export { hmacSha256, fromText, toHex, fromHex }
export type { Bytes }

// ---- base64url -------------------------------------------------------------------------------------------------

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

/** base64url without padding (RFC 7515 section 2): 3 bytes become 4 characters, a last group of 1 or 2 bytes becomes 2 or 3. */
export function b64urlEncode(bytes: Bytes): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    const chars = Math.min(4, bytes.length - i + 1)
    for (let k = 0; k < chars; k++) out += ALPHABET[(n >> (18 - 6 * k)) & 63]
  }
  return out
}

/**
 * Strict decoder. Returns the bytes, or null when the text is not exactly what b64urlEncode could have written:
 * a character outside the alphabet (that includes "=", "+", "/", spaces and line breaks), a length that leaves one lone
 * character, or leftover bits that are not zero.
 */
export function b64urlDecode(text: string): Bytes | null {
  if (text.length % 4 === 1) return null
  const values = Array.from(text, (c) => ALPHABET.indexOf(c))
  if (values.includes(-1)) return null
  const out: Bytes = []
  for (let i = 0; i < values.length; i += 4) {
    const group = values.slice(i, i + 4)
    const n = group.reduce((acc, v, k) => acc | (v << (18 - 6 * k)), 0)
    const bytes = [(n >> 16) & 255, (n >> 8) & 255, n & 255].slice(0, Math.floor((group.length * 6) / 8))
    if ((n & ((1 << (24 - 8 * bytes.length)) - 1)) !== 0) return null
    out.push(...bytes)
  }
  return out
}

/** UTF-8 bytes to text, or null if the bytes are not valid UTF-8. */
export function textOf(bytes: Bytes): string | null {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes)) } catch { return null }
}
export const b64urlText = (text: string): string => b64urlEncode(fromText(text))
export const b64urlToText = (part: string): string | null => { const b = b64urlDecode(part); return b && textOf(b) }

// ---- the running example ---------------------------------------------------------------------------------------

/** 32 bytes, as RFC 7518 section 3.2 asks for HS256. A demo value: real keys come from a random generator. */
export const KEY_TEXT = "demo-hs256-key-not-a-real-secret"
export const KEY = fromText(KEY_TEXT)
export const HEADER_TEXT = '{"alg":"HS256","typ":"JWT"}'
export const ISS = "https://auth.example.test"
export const AUD = "shop-api"
export const IAT = 1700000000
export const EXP = 1700000900 // fifteen minutes after iat
export const NOW = 1700000300 // the clock every figure uses, 300 seconds after the token was made
export const LEEWAY = 30 // seconds of clock skew the verifier forgives
export const claims = (o: { iss?: string; sub?: string; aud?: string; role?: string; iat?: number; exp?: number } = {}) =>
  JSON.stringify({ iss: o.iss ?? ISS, sub: o.sub ?? "alice", aud: o.aud ?? AUD, role: o.role ?? "user", iat: o.iat ?? IAT, exp: o.exp ?? EXP })
export const PAYLOAD_TEXT = claims()

/** The signing input: both parts as base64url, joined by a dot. This exact text is what the signature covers. */
export const signingInput = (headerText: string, payloadText: string): string => `${b64urlText(headerText)}.${b64urlText(payloadText)}`
export const signatureOf = (input: string, key: Bytes = KEY): string => b64urlEncode(hmacSha256(key, fromText(input)))
export function signHs256(headerText: string, payloadText: string, key: Bytes = KEY): string {
  const input = signingInput(headerText, payloadText)
  return `${input}.${signatureOf(input, key)}`
}
export const TOKEN = signHs256(HEADER_TEXT, PAYLOAD_TEXT)

// ---- the verifier ----------------------------------------------------------------------------------------------

/** Constant-time comparison of two byte lists (teaching code: in a real server call the library's compare). */
export function sameBytes(a: Bytes, b: Bytes): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) d |= a[i] ^ b[i]
  return d === 0
}

/** Mistakes a server can make. All false is the careful server. */
export type Flaws = {
  noSignatureCheck: boolean // decodes the payload and trusts it
  allowNone: boolean // lets the token's header choose, so "alg":"none" counts as a valid, unsigned token
  skipExp: boolean // never looks at the expiry
  skipClaims: boolean // never checks iss and aud
  skipTyp: boolean // never checks what kind of token it is
}
export const CAREFUL: Flaws = { noSignatureCheck: false, allowNone: false, skipExp: false, skipClaims: false, skipTyp: false }
export const CARELESS: Flaws = { noSignatureCheck: false, allowNone: true, skipExp: false, skipClaims: true, skipTyp: true }

export type StepId = "shape" | "alg" | "signature" | "type" | "exp" | "nbf" | "iss" | "aud"
export type StepStatus = "pass" | "fail" | "skipped" | "unreached"
export type Step = { id: StepId; label: string; status: StepStatus; note: string }
export type Verdict = { accepted: boolean; reason: string; steps: Step[]; claims: Record<string, unknown> | null }

const LABELS: Record<StepId, string> = {
  shape: "Three parts, each real base64url, each valid JSON where needed",
  alg: "Header algorithm is the one this server expects",
  signature: "Signature matches the header and payload",
  type: "Header typ says this is an access token (JWT)",
  exp: "exp is present, a whole number, and still in the future",
  nbf: "nbf, if present, has been reached",
  iss: "iss is the issuer this server trusts",
  aud: "aud names this server",
}
const ORDER: StepId[] = ["shape", "alg", "signature", "type", "exp", "nbf", "iss", "aud"]

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) // false for booleans, strings, missing, 1.5

function parseObject(part: string): Record<string, unknown> | null {
  const text = b64urlToText(part)
  if (text === null) return null
  try { const v: unknown = JSON.parse(text); return isObject(v) ? v : null } catch { return null }
}

/**
 * The verifier of this lesson. `flaws` switches individual mistakes on; with none it is the order level 2 teaches:
 * shape, algorithm, signature, then claims. Reasons match the code listings word for word.
 */
export function verifyToken(token: string, flaws: Flaws = CAREFUL, now: number = NOW, key: Bytes = KEY): Verdict {
  const steps: Step[] = ORDER.map((id) => ({ id, label: LABELS[id], status: "unreached", note: "" }))
  const set = (id: StepId, status: StepStatus, note: string) => { const s = steps.find((x) => x.id === id)!; s.status = status; s.note = note }
  const fail = (id: StepId, reason: string, note: string): Verdict => { set(id, "fail", note); return { accepted: false, reason: `rejected: ${reason}`, steps, claims: null } }

  const parts = token.split(".")
  const header = parts.length === 3 ? parseObject(parts[0]) : null
  const sig = parts.length === 3 ? b64urlDecode(parts[2]) : null
  if (parts.length !== 3) return fail("shape", "malformed", `${parts.length} part${parts.length === 1 ? "" : "s"} instead of 3`)
  if (!header) return fail("shape", "malformed", "the header is not base64url holding a JSON object")
  if (!sig) return fail("shape", "malformed", "the signature is not valid base64url")
  set("shape", "pass", "3 parts, header decoded")

  // 1. the algorithm
  const alg = header.alg
  let unsigned = false
  if (alg === "none" && flaws.allowNone) { unsigned = true; set("alg", "pass", 'header says "none", so this server skips the signature') }
  else if (alg === "HS256") set("alg", "pass", "HS256, the only algorithm this server's key allows")
  else return fail("alg", "algorithm", `header says ${JSON.stringify(alg)}, but this key only allows HS256`)

  // 2. the signature
  if (flaws.noSignatureCheck) set("signature", "skipped", "this server only decodes: it never checks the signature")
  else if (unsigned) set("signature", "skipped", "no signature needed for alg none")
  else {
    const expected = hmacSha256(key, fromText(`${parts[0]}.${parts[1]}`))
    if (!sameBytes(expected, sig)) return fail("signature", "bad signature", "the HMAC of header and payload is not the signature given")
    set("signature", "pass", "the HMAC of header and payload equals the signature")
  }

  // 3. the kind of token
  if (flaws.skipTyp) set("type", "skipped", "this server does not look at typ")
  else if (header.typ !== "JWT") return fail("type", "wrong type", `typ is ${JSON.stringify(header.typ)}, not "JWT"`)
  else set("type", "pass", 'typ is "JWT"')

  // 4. the claims, only now
  const payload = parseObject(parts[1])
  if (!payload) return fail("exp", "malformed", "the payload is not base64url holding a JSON object")
  if (flaws.skipExp) set("exp", "skipped", "this server does not look at exp")
  else if (!whole(payload.exp)) return fail("exp", "bad exp", "exp is missing or is not a whole number")
  else if (now >= payload.exp + LEEWAY) return fail("exp", "expired", `now ${now} is ${now - payload.exp} s past exp ${payload.exp} (we forgive ${LEEWAY} s)`)
  else set("exp", "pass", `${payload.exp - now} s left`)

  if (payload.nbf === undefined) set("nbf", "pass", "no nbf in this token")
  else if (!whole(payload.nbf)) return fail("nbf", "bad nbf", "nbf is not a whole number")
  else if (now + LEEWAY < payload.nbf) return fail("nbf", "not yet valid", `nbf ${payload.nbf} is in the future`)
  else set("nbf", "pass", "nbf has been reached")

  if (flaws.skipClaims) { set("iss", "skipped", "this server does not look at iss"); set("aud", "skipped", "this server does not look at aud") }
  else {
    if (payload.iss !== ISS) return fail("iss", "wrong issuer", `iss is ${JSON.stringify(payload.iss)}`)
    set("iss", "pass", "iss matches")
    const aud = payload.aud
    if (!(aud === AUD || (Array.isArray(aud) && aud.includes(AUD)))) return fail("aud", "wrong audience", `aud is ${JSON.stringify(aud)}`)
    set("aud", "pass", `aud names ${AUD}`)
  }
  return { accepted: true, reason: `accepted sub=${String(payload.sub)} role=${String(payload.role)}`, steps, claims: payload }
}

// ---- tokens for the labs and the listing -----------------------------------------------------------------------
const [GH, , GS] = TOKEN.split(".")
export const CASES: { id: string; title: string; token: string; note: string }[] = [
  { id: "genuine", title: "The real token", token: TOKEN, note: "Made by the issuer with the real key." },
  { id: "edited", title: "Payload edited to role admin, old signature kept", token: `${GH}.${b64urlText(claims({ role: "admin" }))}.${GS}`, note: "Someone changed the payload and left the signature as it was." },
  { id: "none", title: 'Header says "none", signature removed', token: `${b64urlText('{"alg":"none","typ":"JWT"}')}.${b64urlText(claims({ role: "admin" }))}.`, note: "An unsigned token that claims role admin." },
  { id: "expired", title: "Genuine but old", token: signHs256(HEADER_TEXT, claims({ iat: IAT - 7200, exp: IAT - 6300 })), note: "Properly signed, but exp is long past." },
  { id: "aud", title: "Genuine token for a different service", token: signHs256(HEADER_TEXT, claims({ aud: "admin-api" })), note: "Properly signed by the same issuer, but made for admin-api." },
  { id: "iss", title: "Genuine token from the staging server", token: signHs256(HEADER_TEXT, claims({ iss: "https://staging.example.test" })), note: "The staging server shares this key but is not the issuer this server trusts." },
  { id: "typ", title: "A different kind of token from the same issuer", token: signHs256('{"alg":"HS256","typ":"id+jwt"}', PAYLOAD_TEXT), note: "Properly signed, but typed as an ID token, not an access token." },
]
export const caseToken = (id: string) => CASES.find((c) => c.id === id)!.token

/** Where the three parts of a token sit, for the colouring in the figures. */
export const split = (token: string): [string, string, string] => { const p = token.split("."); return [p[0] ?? "", p[1] ?? "", p.slice(2).join(".")] }

// ---- the RFC 7515 Appendix A.1 example, for the check ----------------------------------------------------------

export const RFC7515_A1 = {
  header: '{"typ":"JWT",\r\n "alg":"HS256"}',
  payload: '{"iss":"joe",\r\n "exp":1300819380,\r\n "http://example.com/is_root":true}',
  key: "AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow",
  headerPart: "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9",
  payloadPart: "eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ",
  signature: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
}

/** The cases the `jwt` code listing prints, in its order, with what the careful server says. */
export function listingCases(): [string, string][] {
  const [h, p, s] = TOKEN.split(".")
  const admin = claims({ role: "admin" })
  const cases: [string, string, number?][] = [
    ["genuine", TOKEN],
    ["edited role", `${h}.${b64urlText(admin)}.${s}`],
    ["alg none", `${b64urlText('{"alg":"none","typ":"JWT"}')}.${b64urlText(admin)}.`],
    ["expired", TOKEN, NOW + 700],
    ["other aud", signHs256(HEADER_TEXT, claims({ aud: "admin-api" }))],
    ["exp as text", signHs256(HEADER_TEXT, PAYLOAD_TEXT.replace(`"exp":${EXP}`, `"exp":"${EXP}"`))],
    ["no exp", signHs256(HEADER_TEXT, PAYLOAD_TEXT.replace(`,"exp":${EXP}`, ""))],
    ["two parts", `${h}.${p}`],
    ["padding added", `${TOKEN}=`],
  ]
  return cases.map(([name, token, now]) => [name, verifyToken(token, CAREFUL, now ?? NOW).reason])
}
