// OAuth 2.0 authorization code flow with PKCE (RFC 6749, RFC 7636, RFC 9700), in one process: example.com's authorization server and photo API,
// the client printshop.example, and alice's browser as plain function calls. Every number the lesson shows comes from here.
// Defences can be switched off one at a time, so the lab can show what each one stops. Time is a number of seconds passed in. SHA-256 comes from lib/sha256.ts.
import { fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export const CLIENT = "printshop"
export const REDIRECT = "https://printshop.example/callback"
export const AUTH_URL = "https://example.com/oauth/authorize"
export const SCOPE = "photos:read"
export const NOW = 1700000000
export const CODE_LIFETIME = 60 // seconds. RFC 6749 section 4.1.2 recommends at most 10 minutes
export const TOKEN_LIFETIME = 3600
export const PHOTOS = ["beach.jpg", "dog.jpg", "cake.jpg"]
export const EVIL_REDIRECT = "https://printshop.example.evil.example/cb"

/** RFC 7636 Appendix B: 32 octets, and the code_verifier and code_challenge they give. */
export const RFC_BYTES = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]
export const ATTACKER_BYTES = RFC_BYTES.map((b) => (b * 5 + 11) & 255)
export const STATE_BYTES = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250]
export const ATTACKER_STATE_BYTES = STATE_BYTES.map((b) => (b * 3 + 1) & 255)

// --- encodings ----------------------------------------------------------------------------------------------
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
/** Base64url without padding (RFC 4648 section 5): three bytes become four characters, "+" and "/" become "-" and "_", no "=". */
export function b64url(b: Bytes): string {
  let out = ""
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0)
    const keep = Math.ceil((Math.min(3, b.length - i) * 8) / 6) // 1 byte gives 2 characters, 2 give 3, 3 give 4
    out += [n >> 18, (n >> 12) & 63, (n >> 6) & 63, n & 63].slice(0, keep).map((c) => ALPHA[c]).join("")
  }
  return out
}
/** Percent-encoding: keep A-Z a-z 0-9 - . _ ~ and write every other byte of the UTF-8 text as %XX. */
export const pct = (s: string) => fromText(s).map((b) => (/[A-Za-z0-9\-._~]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : "%" + b.toString(16).toUpperCase().padStart(2, "0"))).join("")
export const challengeS256 = (verifier: string) => b64url(sha256(fromText(verifier)))
export const RFC_VERIFIER = b64url(RFC_BYTES)
export const RFC_CHALLENGE = challengeS256(RFC_VERIFIER)
export const VERIFIER_OK = /^[A-Za-z0-9\-._~]{43,128}$/
export const query = (p: [string, string][]) => p.map(([k, v]) => `${k}=${pct(v)}`).join("&")
export function param(url: string, key: string): string {
  const q = url.split("?")[1] ?? ""
  for (const kv of q.split("&")) if (kv.startsWith(key + "=")) return kv.slice(key.length + 1)
  return ""
}
/** Compare two texts of any length without stopping at the first difference. */
export function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// --- the defences, one switch each ---------------------------------------------------------------------------
export type Defences = { pkce: boolean; exactRedirect: boolean; state: boolean; once: boolean; scopes: boolean }
export const ALL: Defences = { pkce: true, exactRedirect: true, state: true, once: true, scopes: true }
export const DEFENCE_NAMES: Record<keyof Defences, string> = {
  pkce: "PKCE: the code is tied to a secret only the client holds",
  exactRedirect: "Exact redirect URI match",
  state: "The client checks state",
  once: "A code works once, and a second use revokes the token",
  scopes: "The photo API checks the token's scope",
}

type Grant = { client: string; redirect: string; challenge: string; scope: string; expires: number; used: boolean; token: string }
type Tok = { scope: string; expires: number; revoked: boolean }
export type Auth = { code: string; state: string; location: string; error: string; by: string }
export type Issued = { access: string; scope: string; error: string; by: string; why: string }
export type Api = { status: number; text: string; by: string }

/** example.com's authorization server and photo API. Alice has signed in and said yes to whatever is asked (the consent screen is not modelled). */
export class World {
  codes = new Map<string, Grant>()
  tokens = new Map<string, Tok>()
  n = 0
  def: Defences
  constructor(def: Defences = ALL) { this.def = def }
  /** Pretend-random: a real server draws these from a secure random generator (see the secure random lesson). */
  pretend(prefix: string) { this.n++; return prefix + toHex(sha256(fromText(prefix + this.n))).slice(0, 16) }

  authorize(q: Record<string, string>, now: number): Auth {
    const fail = (error: string, by: string, redirect = false): Auth => ({ code: "", state: "", location: redirect ? `${q.redirect_uri}?error=${error}&state=${q.state ?? ""}` : "", error, by })
    if (q.client_id !== CLIENT) return fail("unknown client_id", "client")
    const redirectOk = this.def.exactRedirect ? q.redirect_uri === REDIRECT : (q.redirect_uri ?? "").startsWith("https://printshop.example")
    if (!redirectOk) return fail("redirect_uri is not registered", "redirect") // an error page for alice: nobody is redirected
    if (q.response_type !== "code") return fail("unsupported_response_type", "response_type", true)
    if (this.def.pkce && (!q.code_challenge || q.code_challenge_method !== "S256")) return fail("invalid_request", "pkce", true)
    if (q.scope !== SCOPE && q.scope !== "photos:read photos:write") return fail("invalid_scope", "scope", true)
    const code = this.pretend("c_")
    this.codes.set(code, { client: q.client_id, redirect: q.redirect_uri, challenge: q.code_challenge ?? "", scope: q.scope, expires: now + CODE_LIFETIME, used: false, token: "" })
    return { code, state: q.state ?? "", location: `${q.redirect_uri}?code=${code}&state=${q.state ?? ""}`, error: "", by: "" }
  }

  token(f: Record<string, string>, now: number): Issued {
    const no = (error: string, by: string, why: string): Issued => ({ access: "", scope: "", error, by, why })
    if (f.grant_type !== "authorization_code") return no("unsupported_grant_type", "grant_type", "only authorization_code is offered")
    const g = this.codes.get(f.code ?? "")
    if (!g) return no("invalid_grant", "code", "no such code")
    if (g.used && this.def.once) {
      const t = this.tokens.get(g.token)
      if (t) t.revoked = true // RFC 6749 section 4.1.2: deny, and revoke what the first use produced
      return no("invalid_grant", "once", "code was used already; its token is revoked")
    }
    if (now >= g.expires) return no("invalid_grant", "expired", "code expired")
    if (f.client_id !== g.client) return no("invalid_grant", "client", "code was issued to another client")
    if (f.redirect_uri !== g.redirect) return no("invalid_grant", "binding", "redirect_uri differs from the one in the authorization request")
    if (g.challenge) {
      const v = f.code_verifier ?? ""
      if (!VERIFIER_OK.test(v) || !sameText(challengeS256(v), g.challenge)) return no("invalid_grant", "pkce", "code_verifier does not match the challenge")
    }
    g.used = true
    const access = this.pretend("t_")
    g.token = access
    this.tokens.set(access, { scope: g.scope, expires: now + TOKEN_LIFETIME, revoked: false })
    return { access, scope: g.scope, error: "", by: "", why: "" }
  }

  /** The photo API. `need` is the scope the call requires. */
  api(access: string, need: string, now: number): Api {
    const t = this.tokens.get(access)
    if (!t || t.revoked || now >= t.expires) return { status: 401, text: "invalid_token", by: "token" }
    if (this.def.scopes && !t.scope.split(" ").includes(need)) return { status: 403, text: "insufficient_scope", by: "scopes" }
    return { status: 200, text: PHOTOS.join(", "), by: "" }
  }
}

/** printshop.example. It keeps its verifier and state between the redirect out and the redirect back. */
export class Client {
  verifier: string
  state: string
  def: Defences
  constructor(def: Defences = ALL, verifierBytes: Bytes = RFC_BYTES, stateBytes: Bytes = STATE_BYTES) {
    this.def = def
    this.verifier = b64url(verifierBytes)
    this.state = b64url(stateBytes)
  }
  params(over: Record<string, string> = {}): [string, string][] {
    const p: Record<string, string> = { response_type: "code", client_id: CLIENT, redirect_uri: REDIRECT, scope: SCOPE, state: this.state, ...over }
    const list: [string, string][] = Object.entries(p)
    if (this.def.pkce) list.push(["code_challenge", challengeS256(this.verifier)], ["code_challenge_method", "S256"])
    return list
  }
  url(over: Record<string, string> = {}) { return `${AUTH_URL}?${query(this.params(over))}` }
  /** The request alice's browser sends to the authorization server, as the server receives it. */
  request(over: Record<string, string> = {}) { return Object.fromEntries(this.params(over)) as Record<string, string> }
  /** Alice's browser comes back with ?code=...&state=... Check state, then exchange the code. */
  finish(w: World, cb: { code: string; state: string }, now: number): Issued {
    if (this.def.state && !sameText(cb.state, this.state)) return { access: "", scope: "", error: "refused", by: "state", why: cb.state ? "state does not match the one this session sent" : "no state came back" }
    const f: Record<string, string> = { grant_type: "authorization_code", code: cb.code, client_id: CLIENT, redirect_uri: REDIRECT }
    if (this.def.pkce) f.code_verifier = this.verifier
    return w.token(f, now)
  }
}

// --- the attacks --------------------------------------------------------------------------------------------
export type Row = { id: string; name: string; result: string; by: string; succeeded: boolean }
export const ATTACKS: { id: string; name: string }[] = [
  { id: "stolen", name: "A stolen code, no verifier" },
  { id: "redirect", name: "A link with another redirect URI" },
  { id: "state", name: "A forged callback, without alice's state" },
  { id: "twice", name: "The same code sent twice" },
  { id: "scope", name: "A call that needs a scope the token lacks" },
]

/** A fresh world, alice's client has started a flow and alice has said yes. Returns what the redirect carried. */
function aliceSaysYes(def: Defences) {
  const w = new World(def)
  const c = new Client(def)
  const a = w.authorize(c.request(), NOW)
  return { w, c, a }
}

export function attack(id: string, def: Defences = ALL): Row {
  const name = ATTACKS.find((x) => x.id === id)!.name
  const row = (result: string, by: string, succeeded: boolean): Row => ({ id, name, result, by, succeeded })
  if (id === "stolen") {
    const { w, a } = aliceSaysYes(def)
    const r = w.token({ grant_type: "authorization_code", code: a.code, client_id: CLIENT, redirect_uri: REDIRECT }, NOW + 2) // the attacker has the code, not the verifier
    return r.access ? row("The attacker redeemed alice's code and holds an access token for her photos.", "", true) : row(`The token endpoint answered ${r.error}.`, r.by, false)
  }
  if (id === "redirect") {
    // The attacker built the link himself, with his own verifier, so only the redirect check can stop him.
    const w = new World(def)
    const evil = new Client(def, ATTACKER_BYTES, ATTACKER_STATE_BYTES)
    const a = w.authorize(evil.request({ redirect_uri: EVIL_REDIRECT }), NOW)
    if (!a.code) return row(`Alice sees an error page and nobody is redirected (${a.error}).`, a.by, false)
    const f: Record<string, string> = { grant_type: "authorization_code", code: a.code, client_id: CLIENT, redirect_uri: EVIL_REDIRECT }
    if (def.pkce) f.code_verifier = evil.verifier
    const r = w.token(f, NOW + 2)
    return r.access ? row("Alice's code went to the attacker's site, and he redeemed it: he holds an access token for her photos.", "", true) : row(`The code reached the attacker, but the token endpoint answered ${r.error}.`, r.by, false)
  }
  if (id === "state") {
    // The attacker finished a flow of his own and tricks alice's browser into loading his callback in her session.
    const w = new World(def)
    const mine = new Client(def, ATTACKER_BYTES, ATTACKER_STATE_BYTES)
    const his = w.authorize(mine.request(), NOW)
    const alice = new Client(def)
    const r = alice.finish(w, { code: his.code, state: "" }, NOW + 2)
    return r.access ? row("printshop now holds a token for the attacker's account, so alice's printshop account is linked to it.", "", true) : row(`printshop refused: ${r.why}.`, r.by, false)
  }
  if (id === "twice") {
    const { w, c, a } = aliceSaysYes(def)
    const first = c.finish(w, a, NOW + 2)
    const again = c.finish(w, a, NOW + 3) // the same request replayed, for example from a leaked log
    if (again.access) return row("A second token was issued for the same code.", "", true)
    const after = w.api(first.access, SCOPE, NOW + 4)
    return row(`The second use got ${again.error}. The first token now gets ${after.status} ${after.text}.`, again.by, false)
  }
  const { w, c, a } = aliceSaysYes(def) // "scope"
  const t = c.finish(w, a, NOW + 2)
  const r = w.api(t.access, "photos:write", NOW + 3)
  return r.status === 200 ? row("The call that needs photos:write worked with a read-only token.", "", true) : row(`The photo API answered ${r.status} ${r.text}.`, r.by, false)
}

export const runAttacks = (def: Defences = ALL): Row[] => ATTACKS.map((x) => attack(x.id, def))

// --- the whole run, as the listing prints it -------------------------------------------------------------------
export function flowLines(): string[] {
  const out: string[] = []
  const line = (label: string, text: string) => out.push(`${label.padEnd(18)}: ${text}`)
  const w = new World(ALL)
  const c = new Client(ALL)
  line("authorize url", c.url())
  const a = w.authorize(c.request(), NOW)
  line("callback", a.location)
  const t = c.finish(w, a, NOW + 2)
  line("access token", `${t.access} (scope ${t.scope})`)
  const ok = w.api(t.access, SCOPE, NOW + 3)
  line("GET /photos", `${ok.status} ${ok.text}`)

  const fresh = () => w.authorize(c.request(), NOW + 10)
  const base = (code: string): Record<string, string> => ({ grant_type: "authorization_code", code, client_id: CLIENT, redirect_uri: REDIRECT })

  let r = w.token(base(fresh().code), NOW + 12)
  line("stolen code", `${r.error} (stopped by ${r.by})`)
  r = w.token({ ...base(fresh().code), code_verifier: b64url(ATTACKER_BYTES) }, NOW + 12)
  line("wrong verifier", `${r.error} (stopped by ${r.by})`)
  const bad = w.authorize(c.request({ redirect_uri: EVIL_REDIRECT }), NOW + 10)
  line("evil redirect", `${bad.error}, nobody is redirected (stopped by ${bad.by})`)
  r = w.token({ ...base(fresh().code), redirect_uri: EVIL_REDIRECT, code_verifier: c.verifier }, NOW + 12)
  line("redirect at token", `${r.error} (stopped by ${r.by})`)
  const cb = fresh()
  r = c.finish(w, { code: cb.code, state: "" }, NOW + 12)
  line("no state", `${r.error} (stopped by ${r.by})`)
  r = c.finish(w, { code: cb.code, state: b64url(ATTACKER_STATE_BYTES) }, NOW + 12)
  line("wrong state", `${r.error} (stopped by ${r.by})`)
  const again = fresh()
  const t1 = c.finish(w, again, NOW + 12)
  r = c.finish(w, again, NOW + 13)
  line("code twice", `${r.error} (stopped by ${r.by}), first token now ${w.api(t1.access, SCOPE, NOW + 14).status}`)
  const wr = w.api(t.access, "photos:write", NOW + 15)
  line("write scope", `${wr.status} ${wr.text} (stopped by ${wr.by})`)
  const nopkce = w.authorize({ response_type: "code", client_id: CLIENT, redirect_uri: REDIRECT, scope: SCOPE, state: c.state }, NOW + 10)
  line("no challenge", `${nopkce.error} (stopped by ${nopkce.by})`)
  return out
}
