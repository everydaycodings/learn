// Bearer access tokens (RFC 6750) and refresh token rotation with reuse detection (RFC 9700 section 4.14).
// Built on lib/jwt.ts (HMAC-SHA-256 and base64url) and lib/hmac.ts (SHA-256). Every number the lesson shows comes from here.
// Checked in lib/__checks__/bearer.check.ts.
import { hmacSha256, fromText, toHex, b64urlEncode, b64urlDecode, b64urlText, b64urlToText, sameBytes, type Bytes } from "./jwt.ts"
import { sha256 } from "./hmac.ts"

export { toHex, fromText, b64urlText }
export type { Bytes }

// ---- the running example: alice calls api.example.com -------------------------------------------------------------
export const KEY_TEXT = "example-api-signing-key-0123456789"
export const KEY = fromText(KEY_TEXT)
export const ISS = "https://auth.example.com"
export const AUD = "api.example.com"
export const OTHER_AUD = "billing.example.com"
export const NOW = 1700000000 // the fixed clock: the second the access token is made
export const ACCESS_TTL = 900 // fifteen minutes
export const REFRESH_TTL = 30 * 86400 // thirty days
export const DAY = 86400
export const HEADER_TEXT = '{"alg":"HS256","typ":"JWT"}'

// ---- the Authorization header ------------------------------------------------------------------------------------
/** RFC 6750 section 2.1: credentials = "Bearer" 1*SP b64token. The scheme name is not case sensitive (RFC 9110). Null when no token. */
export function bearerOf(header: string | null): string | null {
  const m = /^Bearer +([A-Za-z0-9\-._~+/]+=*)$/i.exec(header ?? "")
  return m ? m[1] : null
}

// ---- issue and verify ---------------------------------------------------------------------------------------------
export function payloadText(o: { sub?: string; scope?: string; aud?: string; iat?: number; exp?: number | string | null } = {}): string {
  const exp = o.exp === undefined ? (o.iat ?? NOW) + ACCESS_TTL : o.exp
  const expPart = exp === null ? "" : `,"exp":${typeof exp === "string" ? JSON.stringify(exp) : exp}`
  return `{"iss":"${ISS}","sub":"${o.sub ?? "alice"}","aud":"${o.aud ?? AUD}","scope":"${o.scope ?? "read"}","iat":${o.iat ?? NOW}${expPart}}`
}

export const signingInput = (headerText: string, payload: string): string => `${b64urlText(headerText)}.${b64urlText(payload)}`
export const signatureOf = (input: string, key: Bytes = KEY): string => b64urlEncode(hmacSha256(key, fromText(input)))
export function sign(headerText: string, payload: string, key: Bytes = KEY): string {
  const input = signingInput(headerText, payload)
  return `${input}.${signatureOf(input, key)}`
}
/** Issue alice's access token. */
export const issueAccess = (o: Parameters<typeof payloadText>[0] = {}, key: Bytes = KEY): string => sign(HEADER_TEXT, payloadText(o), key)
export const TOKEN = issueAccess()

export type Verdict = { ok: boolean; reason: string; sub: string | null; scope: string | null }
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
function parseObject(part: string): Record<string, unknown> | null {
  const text = b64urlToText(part)
  if (text === null) return null
  try { const v: unknown = JSON.parse(text); return isObject(v) ? v : null } catch { return null }
}

/** The order: empty, shape, algorithm, signature, and only then the claims. Reasons match the listings word for word. */
export function verifyAccess(token: string, now: number, key: Bytes = KEY, aud: string = AUD): Verdict {
  const no = (reason: string): Verdict => ({ ok: false, reason, sub: null, scope: null })
  if (token === "") return no("empty token")
  const parts = token.split(".")
  const header = parts.length === 3 ? parseObject(parts[0]) : null
  const given = parts.length === 3 ? b64urlDecode(parts[2]) : null
  if (!header || !given) return no("malformed")
  if (header.alg !== "HS256") return no("algorithm") // the server decides the algorithm, never the token
  if (!sameBytes(hmacSha256(key, fromText(`${parts[0]}.${parts[1]}`)), given)) return no("bad signature")
  const claims = parseObject(parts[1])
  if (!claims) return no("malformed")
  const exp = claims.exp
  if (typeof exp !== "number" || !Number.isInteger(exp)) return no("bad exp")
  if (now >= exp) return no("expired") // exp is the first second the token no longer works
  if (claims.aud !== aud) return no("wrong audience")
  return { ok: true, reason: "ok", sub: String(claims.sub), scope: String(claims.scope) }
}

/** What the API answers for a token. The client only learns "invalid_token"; the reason goes to the server log. */
export function respond(token: string, now: number): string {
  const v = verifyAccess(token, now)
  return v.ok ? `200 sub=${v.sub} scope=${v.scope}` : `401 invalid_token (logged: ${v.reason})`
}
export const handle = (header: string | null, now: number): string => {
  const t = bearerOf(header)
  return t === null ? "401 no credentials" : respond(t, now)
}

/** The token with its middle part replaced and the old signature kept. */
export function swapPayload(token: string, payload: string): string {
  const p = token.split(".")
  return `${p[0]}.${b64urlText(payload)}.${p[2]}`
}
/** The token with a different header, and no signature (as an attacker sends for "alg":"none"). */
export const unsigned = (payload: string): string => `${b64urlText('{"alg":"none","typ":"JWT"}')}.${b64urlText(payload)}.`

// ---- opaque tokens: the server looks it up ---------------------------------------------------------------------
export const OPAQUE_TOKEN = "at_" + toHex(sha256(fromText("opaque-demo"))).slice(0, 32)
export type OpaqueRow = { exp: number; revoked: boolean } | null
export const opaqueCheck = (row: OpaqueRow, now: number): string => (!row ? "unknown token" : row.revoked ? "revoked" : now >= row.exp ? "expired" : "active")

// ---- how long a thief keeps access to a stolen access token ----------------------------------------------------
export type Kind = "opaque" | "self"
/** Seconds of access a thief gets from an access token of lifetime ttl, copied `copied` seconds after it was made. alice signs out `signOut` seconds after it was made (null: never). */
export function thiefSeconds(ttl: number, copied: number, kind: Kind, signOut: number | null): number {
  const end = kind === "opaque" && signOut !== null ? Math.min(ttl, Math.max(signOut, copied)) : ttl
  return Math.max(0, end - copied)
}

// ---- the refresh store ------------------------------------------------------------------------------------------
export type Mode = "none" | "rotate" | "detect"
export type RToken = { family: number; used: boolean; expires: number }
export type Store = { mode: Mode; tokens: Record<string, RToken>; revoked: number[]; count: number; families: number }
export const newStore = (mode: Mode): Store => ({ mode, tokens: {}, revoked: [], count: 0, families: 0 })
export const hashOf = (token: string): string => toHex(sha256(fromText(token)))
/** Demo only: a counter makes the tokens repeatable. A real server draws 32 bytes from its secure random generator. */
export const mint = (n: number): string => "rt_" + toHex(sha256(fromText(`demo-refresh-${n}`))).slice(0, 32)

function add(store: Store, family: number, now: number): string {
  const token = mint(++store.count)
  store.tokens[hashOf(token)] = { family, used: false, expires: now + REFRESH_TTL }
  return token
}
export function login(store: Store, now: number): string { return add(store, ++store.families, now) }

export type Decision = "unknown" | "revoked" | "expired" | "reuse" | "ok"
export function decide(rec: RToken | null, familyRevoked: boolean, now: number): Decision {
  if (!rec) return "unknown"
  if (familyRevoked) return "revoked"
  if (now >= rec.expires) return "expired"
  return rec.used ? "reuse" : "ok"
}

export type Refreshed = { status: string; token: string | null }
export function refresh(store: Store, token: string, now: number): Refreshed {
  const rec = store.tokens[hashOf(token)] ?? null
  const d = decide(rec, rec ? store.revoked.includes(rec.family) : false, now)
  if (d === "unknown") return { status: "unknown token", token: null }
  if (d === "revoked") return { status: "family revoked", token: null }
  if (d === "expired") return { status: "expired", token: null }
  if (d === "reuse") {
    if (store.mode === "detect") { store.revoked.push(rec!.family); return { status: "reuse: family revoked", token: null } }
    return { status: "refused: used before", token: null }
  }
  if (store.mode === "none") return { status: "ok", token } // the same token works again until it expires
  rec!.used = true
  return { status: "ok", token: add(store, rec!.family, now) }
}

export type Line = { label: string; who: "alice" | "attacker"; status: string; ok: boolean }
/** The break-it story. alice signs in at second 0, an attacker copies her refresh token at second 100 and uses it at 200. */
export function scenario(mode: Mode): Line[] {
  const s = newStore(mode)
  const first = login(s, 0)
  let alice = first
  let thief = first
  const out: Line[] = []
  const step = (who: "alice" | "attacker", label: string, at: number) => {
    const r = refresh(s, who === "alice" ? alice : thief, at)
    if (r.token) { if (who === "alice") alice = r.token; else thief = r.token }
    out.push({ label, who, status: r.status, ok: r.status === "ok" })
  }
  step("attacker", "attacker, minute 3", 200)
  step("alice", "alice, hour 1", 3600)
  step("attacker", "attacker, day 10", 10 * DAY)
  step("attacker", "attacker, day 29", 29 * DAY)
  step("attacker", "attacker, day 45", 45 * DAY)
  step("attacker", "attacker, day 70", 70 * DAY)
  return out
}
