// OpenID Connect ID tokens: ES256 signing and verifying, the validation steps of OIDC Core 1.0 section 3.1.3.7, discovery and keys,
// and a tiny in-process login (provider + relying party). Every number the lesson shows comes from here.
// Curve arithmetic is lib/ecc.ts, ECDSA with RFC 6979 nonces is lib/signatures.ts, base64url is lib/jwt.ts.
// Checked in lib/__checks__/oidc.check.ts against RFC 7515 Appendix A.3 (an ES256 token) and node:crypto.
import { P256, mul, type Point } from "./ecc.ts"
import { b64urlDecode, b64urlEncode, b64urlText, b64urlToText, fromHex, fromText, toHex } from "./jwt.ts"
import { ecdsaSignDet, ecdsaVerify } from "./signatures.ts"
import { sha256, type Bytes } from "./sha256.ts"

export { b64urlDecode, b64urlEncode, b64urlText, b64urlToText, toHex }

// ---- The running example: alice signs in to printshop.example with her example.com account ----
export const ISS = "https://accounts.example.com"
export const CLIENT = "printshop-web" // printshop's client_id at example.com
export const OTHER_CLIENT = "photoprint-app" // a different app that also uses example.com
export const SUB = "248289761001" // alice's id at example.com: opaque, never reused, never her email
export const EMAIL = "alice@example.com"
export const NONCE = "n-0S6_WzA2Mjf3kQp9XvTg" // the value printshop stored in alice's session before sending her away
export const IAT = 1700000000
export const AUTH_TIME = 1699999950 // alice typed her password 50 seconds before the token was made
export const EXP = IAT + 600
export const NOW = IAT + 100 // the one fixed clock
export const LEEWAY = 30
export const JWKS_URI = `${ISS}/jwks.json`
export const WELL_KNOWN = `${ISS}/.well-known/openid-configuration`

// ---- Test keys (P-256). Anyone can read these private keys: never use them for anything real. ----
export type TestKey = { kid: string; d: bigint }
const D = {
  k1: 0xc9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721n, // RFC 6979 appendix A.2.5
  k2: 0x7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8n,
  mallory: 0x1f2e3d4c5b6a79880716253443526170899a8b7c6d5e4f30211203948576a5b4n,
  other: 0x3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2bn,
}
export const K1: TestKey = { kid: "k1", d: D.k1 }
export const K2: TestKey = { kid: "k2", d: D.k2 }
export const MALLORY: TestKey = { kid: "k1", d: D.mallory } // claims to be k1, is not
export const OTHER: TestKey = { kid: "o1", d: D.other } // the key of a second provider, login.other.example
export const OTHER_ISS = "https://login.other.example"

export type Jwk = { kty: "EC"; crv: "P-256"; kid: string; use: "sig"; alg: "ES256"; x: string; y: string }
export type Jwks = { keys: Jwk[] }
const pub = (k: TestKey) => mul(P256, k.d, P256.g)!
const b64 = (v: bigint) => b64urlEncode(fromHex(v.toString(16).padStart(64, "0")))
export const jwkOf = (k: TestKey): Jwk => ({ kty: "EC", crv: "P-256", kid: k.kid, use: "sig", alg: "ES256", x: b64(pub(k).x), y: b64(pub(k).y) })
export const jwksOf = (...keys: TestKey[]): Jwks => ({ keys: keys.map(jwkOf) })

// ---- Signing and verifying (JWS, RFC 7515): the signature is r then s, 32 bytes each, over the first two parts ----
const be = (v: bigint) => fromHex(v.toString(16).padStart(64, "0"))
const num = (b: Bytes) => BigInt("0x" + (toHex(b) || "0"))

const signed = new Map<string, string>()
export function signInput(input: string, key: TestKey): string {
  const memo = `${key.kid}|${key.d}|${input}`
  const hit = signed.get(memo)
  if (hit) return hit
  const { r, s } = ecdsaSignDet(P256, key.d, sha256(fromText(input)))
  const out = b64urlEncode([...be(r), ...be(s)])
  signed.set(memo, out)
  return out
}
export function jwkPoint(jwk: Pick<Jwk, "x" | "y">): Point | null {
  const x = b64urlDecode(jwk.x), y = b64urlDecode(jwk.y)
  return x && y && x.length === 32 && y.length === 32 ? { x: num(x), y: num(y) } : null
}
const seen = new Map<string, boolean>() // the same check is asked many times by the labs: P-256 in BigInt is slow enough to be worth remembering
/** True only for a 64-byte signature that verifies. Never throws. */
export function verifyInput(input: string, sigPart: string, jwk: Pick<Jwk, "x" | "y">): boolean {
  const memo = `${jwk.x}|${jwk.y}|${input}|${sigPart}`
  const hit = seen.get(memo)
  if (hit !== undefined) return hit
  const sig = b64urlDecode(sigPart), Q = jwkPoint(jwk)
  const ok = !!sig && sig.length === 64 && !!Q && ecdsaVerify(P256, Q, sha256(fromText(input)), { r: num(sig.slice(0, 32)), s: num(sig.slice(32)) })
  seen.set(memo, ok)
  return ok
}

export type Claims = Record<string, unknown>
export const claimsText = (o: { iss?: string; sub?: string; aud?: string; exp?: number; iat?: number; nonce?: string | null; auth_time?: number; azp?: string; email?: string; email_verified?: boolean } = {}) => {
  const c: Claims = { iss: o.iss ?? ISS, sub: o.sub ?? SUB, aud: o.aud ?? CLIENT, exp: o.exp ?? EXP, iat: o.iat ?? IAT, auth_time: o.auth_time ?? AUTH_TIME }
  if (o.nonce !== null) c.nonce = o.nonce ?? NONCE
  if (o.azp) c.azp = o.azp
  if (o.email) { c.email = o.email; c.email_verified = o.email_verified ?? true }
  return JSON.stringify(c)
}
export const headerText = (kid: string, alg = "ES256") => JSON.stringify({ alg, kid, typ: "JWT" })
export const signingInput = (header: string, payload: string) => `${b64urlText(header)}.${b64urlText(payload)}`
export function mint(payload: string, key: TestKey, header = headerText(key.kid)): string {
  const input = signingInput(header, payload)
  return `${input}.${signInput(input, key)}`
}
/** A token with alg none: a header, a payload and an empty signature. */
export const unsigned = (payload: string, kid = "k1") => `${signingInput(headerText(kid, "none"), payload)}.`
export const split = (token: string): [string, string, string] => { const p = token.split("."); return [p[0] ?? "", p[1] ?? "", p.slice(2).join(".")] }

// ---- Validation: OIDC Core 1.0 section 3.1.3.7, in the order the lesson teaches ----
export type StepId = "shape" | "alg" | "kid" | "signature" | "iss" | "aud" | "exp" | "nonce"
export const STEPS: { id: StepId; label: string; reason: string }[] = [
  { id: "shape", label: "Three parts that decode", reason: "malformed" },
  { id: "alg", label: "Algorithm is the one we expect", reason: "algorithm" },
  { id: "kid", label: "Key id is in the provider's key set", reason: "unknown key" },
  { id: "signature", label: "Signature verifies with that key", reason: "bad signature" },
  { id: "iss", label: "iss is exactly the provider we asked", reason: "wrong issuer" },
  { id: "aud", label: "aud contains our client id (and azp, if any, is ours)", reason: "wrong audience" },
  { id: "exp", label: "The time is before exp", reason: "expired" },
  { id: "nonce", label: "nonce is the one stored in this session", reason: "nonce mismatch" },
]
export type StepStatus = "pass" | "fail" | "skipped" | "unreached"
export type Step = { id: StepId; label: string; status: StepStatus; note: string }
export type Verdict = { accepted: boolean; reason: string; steps: Step[]; claims: Claims | null }
export type Expect = { iss: string; aud: string; nonce: string | null }
export const EXPECT: Expect = { iss: ISS, aud: CLIENT, nonce: NONCE }

const isObject = (v: unknown): v is Claims => typeof v === "object" && v !== null && !Array.isArray(v)
const objectOf = (part: string): Claims | null => {
  const t = b64urlToText(part)
  if (t === null) return null
  try { const v: unknown = JSON.parse(t); return isObject(v) ? v : null } catch { return null }
}

/** `skip` lists steps a careless relying party leaves out, so the lessons labs can show what each one stops. */
export function validate(token: string, jwks: Jwks, expect: Expect = EXPECT, now: number = NOW, skip: StepId[] = []): Verdict {
  const steps: Step[] = STEPS.map((s) => ({ id: s.id, label: s.label, status: "unreached", note: "" }))
  let claims: Claims | null = null
  const reject = (id: StepId, note: string): Verdict => {
    const st = steps.find((s) => s.id === id)!
    st.status = "fail"; st.note = note
    return { accepted: false, reason: STEPS.find((s) => s.id === id)!.reason, steps, claims }
  }
  const run = (id: StepId, test: () => string | null): Verdict | null => {
    const st = steps.find((s) => s.id === id)!
    if (skip.includes(id)) { st.status = "skipped"; st.note = "not checked"; return null }
    const bad = test()
    if (bad !== null) return reject(id, bad)
    st.status = "pass"; return null
  }
  const parts = token.split(".")
  let header: Claims | null = null, sig: Bytes | null = null
  const shape = run("shape", () => {
    if (parts.length !== 3) return "not three parts"
    header = objectOf(parts[0]); claims = objectOf(parts[1]); sig = parts[2] === "" ? [] : b64urlDecode(parts[2])
    return header && claims && sig ? null : "a part is not base64url JSON"
  })
  if (shape) return shape
  steps[0].note = "header, payload, signature decode"
  const h = header as unknown as Claims, c = claims as unknown as Claims
  let key: Jwk | undefined
  const alg = run("alg", () => (h.alg === "ES256" ? null : `alg is ${JSON.stringify(h.alg)}, we only accept "ES256"`))
  if (alg) return alg
  const kid = run("kid", () => {
    key = jwks.keys.find((k) => typeof h.kid === "string" && k.kid === h.kid)
    return key ? null : `no key with kid ${JSON.stringify(h.kid)}`
  })
  if (kid) return kid
  const sg = run("signature", () => (key && verifyInput(`${parts[0]}.${parts[1]}`, parts[2], key) ? null : "the signature does not match"))
  if (sg) return sg
  const iss = run("iss", () => (c.iss === expect.iss ? null : `iss is ${JSON.stringify(c.iss)}`))
  if (iss) return iss
  const aud = run("aud", () => {
    const list = Array.isArray(c.aud) ? c.aud : [c.aud]
    if (!list.length || list.some((a) => a !== expect.aud)) return `aud is ${JSON.stringify(c.aud)}`
    return c.azp !== undefined && c.azp !== expect.aud ? `azp is ${JSON.stringify(c.azp)}` : null
  })
  if (aud) return aud
  const exp = run("exp", () => {
    if (typeof c.exp !== "number" || !Number.isInteger(c.exp)) return "exp is missing or not a whole number"
    return now >= c.exp + LEEWAY ? `now ${now} is past exp ${c.exp} (plus ${LEEWAY} s leeway)` : null
  })
  if (exp) return exp
  const nonce = run("nonce", () => (expect.nonce !== null && c.nonce === expect.nonce ? null : `nonce is ${JSON.stringify(c.nonce ?? null)}`))
  if (nonce) return nonce
  for (const s of steps) if (s.status === "pass" && !s.note) s.note = "ok"
  return { accepted: true, reason: "accepted", steps, claims }
}
export const describe = (v: Verdict) => (v.accepted ? `accepted sub=${v.claims!.sub as string}` : `rejected: ${v.reason}`)

// ---- A login in one process: a provider (discovery, keys, rotation) and a relying party that checks everything ----
export type Provider = { issuer: string; keys: TestKey[]; published: Jwk[]; active: TestKey }
export const provider = (issuer: string, key: TestKey): Provider => ({ issuer, keys: [key], published: [jwkOf(key)], active: key })
/** Rotation: publish the new key beside the old one, then sign with the new one. The old key is retired later. */
export function rotate(p: Provider, key: TestKey): void { p.keys.push(key); p.published.push(jwkOf(key)); p.active = key }
export const discovery = (p: Provider) => JSON.stringify({
  issuer: p.issuer, authorization_endpoint: `${p.issuer}/authorize`, token_endpoint: `${p.issuer}/token`, jwks_uri: `${p.issuer}/jwks.json`,
  id_token_signing_alg_values_supported: ["ES256"], subject_types_supported: ["public"], response_types_supported: ["code"],
})
export type Account = { id: number; iss: string; sub: string; email: string }
export type Rp = { jwks: Jwk[]; accounts: Account[]; sessions: Record<string, { state: string; nonce: string }>; fetches: number }
export const newRp = (p: Provider): Rp => ({ jwks: [...p.published], accounts: [{ id: 1, iss: ISS, sub: SUB, email: EMAIL }], sessions: {}, fetches: 1 })
/** Validate, and when the key id is unknown fetch the key set once and try again (that is how rotation reaches a cache). */
export function check(rp: Rp, p: Provider, token: string, expect: Expect, now = NOW): { verdict: Verdict; refetched: boolean } {
  let verdict = validate(token, { keys: rp.jwks }, expect, now)
  let refetched = false
  if (!verdict.accepted && verdict.reason === "unknown key") { rp.jwks = [...p.published]; rp.fetches++; refetched = true; verdict = validate(token, { keys: rp.jwks }, expect, now) }
  return { verdict, refetched }
}
/** Find or make the account. Naive: by email. Careful: by issuer and sub. Returns the account id. */
export function link(rp: Rp, claims: Claims, by: "email" | "iss+sub"): number {
  const found = rp.accounts.find((a) => (by === "email" ? a.email === claims.email : a.iss === claims.iss && a.sub === claims.sub))
  if (found) return found.id
  const id = rp.accounts.length + 1
  rp.accounts.push({ id, iss: String(claims.iss), sub: String(claims.sub), email: String(claims.email ?? "") })
  return id
}
