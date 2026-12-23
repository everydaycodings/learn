// Cross-site request forgery: which requests change things, site versus origin, the SameSite cookie rule, the per-session token, the signed
// double-submit token, the Origin / Sec-Fetch-Site decision, and the break-it matrix (four attacks against seven defences).
// HMAC comes from lib/hmac.ts, so the page needs no Node modules. Every output is reproducible: tokens come from a counter, not from a clock.
import { fromText, hmacSha256, toHex, type Bytes } from "./hmac.ts"

export const APP = "https://example.com"
export const EVIL = "https://evil.example"
export const SIBLING = "https://blog.example.com"
export const USER = "alice"
export const SID = "2a35404b56616c77828d98a3aeb9c4cf" // alice's session id (the one the sessions lesson shows)
export const BOB_SID = "4f5a65707b86919ca7b2bdc8d3dee9f4"
export const KEY: Bytes = fromText("example.com csrf demo key, not a secret")

// --- methods ------------------------------------------------------------------------------------------------
/** Safe methods (RFC 9110, section 9.2.1): they promise not to change anything. Matching is exact, so an odd spelling counts as changing. */
export const SAFE_METHODS = ["GET", "HEAD", "OPTIONS", "TRACE"]
export const isStateChanging = (method: unknown): boolean => !(typeof method === "string" && SAFE_METHODS.includes(method))

// --- site versus origin -------------------------------------------------------------------------------------
/** A tiny stand-in for the Public Suffix List. Browsers use the real list, which has thousands of entries. */
export const SUFFIXES = ["com", "org", "net", "example", "co.uk", "github.io"]
const ORIGIN_RE = /^(https?):\/\/([a-z0-9.-]+)(:\d+)?$/
/** "https://blog.example.com" -> ["https", "blog.example.com", ""], or null when it is not an origin. */
export function parseOrigin(o: unknown): [string, string, string] | null {
  const m = typeof o === "string" ? ORIGIN_RE.exec(o) : null
  return m ? [m[1], m[2], m[3] ?? ""] : null
}
/** The registrable domain: one label more than the longest public suffix. alice.github.io is its own site; blog.example.com belongs to example.com. */
export function registrable(host: string): string {
  const labels = host.split(".")
  let n = 1 // a name no list knows: treat its last label as the suffix
  for (const s of SUFFIXES) {
    const k = s.split(".").length
    if (host === s || host.endsWith("." + s)) n = Math.max(n, k)
  }
  return labels.slice(Math.max(0, labels.length - n - 1)).join(".")
}
export type Relation = "same-origin" | "same-site" | "cross-site"
/** How the page that sends a request relates to the server it sends to. The site includes the scheme, so http and https differ. */
export function relation(from: string, to: string): Relation {
  const a = parseOrigin(from), b = parseOrigin(to)
  if (!a || !b) return "cross-site"
  if (a.join("|") === b.join("|")) return "same-origin"
  return a[0] === b[0] && registrable(a[1]) === registrable(b[1]) ? "same-site" : "cross-site"
}

// --- the cookie rule ----------------------------------------------------------------------------------------
export type SameSite = "None" | "Lax" | "Strict"
/** Does the browser attach a SameSite cookie? topLevel: the request loads a whole page (a link, a form), not a picture, frame or fetch. */
export function cookieSent(attr: SameSite, rel: Relation, method: string, topLevel: boolean): boolean {
  if (attr === "None" || rel !== "cross-site") return true
  if (attr === "Strict") return false
  return topLevel && !isStateChanging(method) // Lax: only a top-level navigation by a safe method
}

// --- tokens -------------------------------------------------------------------------------------------------
/** The n-th pretend-random token: 16 bytes written as 32 hex characters. A real server uses a secure random generator. */
export function demoToken(n: number): string {
  let s = ""
  for (let j = 0; j < 16; j++) s += ((n * 53 + j * 7 + 3) % 256).toString(16).padStart(2, "0")
  return s
}
/** Compare two strings without stopping at the first difference. The length is not secret, so a different length returns at once. */
export function ctEqual(a: unknown, b: unknown): boolean {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
/** Synchronizer token: one random token per session, kept on the server. Missing, empty, wrong and other-session tokens are all refused. */
export class TokenStore {
  tokens = new Map<string, string>()
  private n = 0
  issue(sid: string): string {
    let t = this.tokens.get(sid)
    if (t === undefined) { t = demoToken(++this.n); this.tokens.set(sid, t) }
    return t
  }
  check(sid: unknown, submitted: unknown): { ok: boolean; why: string } {
    const want = typeof sid === "string" ? this.tokens.get(sid) : undefined
    if (want === undefined) return { ok: false, why: "no token for this session" }
    if (typeof submitted !== "string" || submitted === "") return { ok: false, why: "token missing" }
    return ctEqual(want, submitted) ? { ok: true, why: "token matches" } : { ok: false, why: "wrong token" }
  }
}
/** Length-prefixed fields, so "ab"+"c" and "a"+"bc" can never produce the same bytes. */
const field = (s: string) => `${s.length}:${s}`
export const tagOf = (key: Bytes, sid: string, rand: string): string => toHex(hmacSha256(key, fromText(field(sid) + field(rand))))
/** Signed double-submit token: random value, a dot, and an HMAC over the session id and the random value. */
export const signToken = (key: Bytes, sid: string, rand: string): string => `${rand}.${tagOf(key, sid, rand)}`
export function checkSigned(key: Bytes, sid: unknown, cookie: unknown, submitted: unknown): { ok: boolean; why: string } {
  if (typeof sid !== "string" || sid === "") return { ok: false, why: "no session" }
  if (typeof cookie !== "string" || typeof submitted !== "string" || cookie === "" || submitted === "") return { ok: false, why: "token missing" }
  if (!ctEqual(cookie, submitted)) return { ok: false, why: "cookie and field differ" }
  const m = /^([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(submitted)
  if (!m) return { ok: false, why: "malformed token" }
  return ctEqual(tagOf(key, sid, m[1]), m[2]) ? { ok: true, why: "token matches" } : { ok: false, why: "tag does not fit this session" }
}
/** The naive double-submit: the cookie and the field only have to agree. Anyone who can set a cookie can make them agree. */
export const checkNaive = (cookie: unknown, submitted: unknown): { ok: boolean; why: string } =>
  typeof cookie === "string" && cookie !== "" && ctEqual(cookie, submitted) ? { ok: true, why: "cookie equals field" } : { ok: false, why: "cookie and field differ or missing" }

// --- simple requests and preflight ----------------------------------------------------------------------------
export const SIMPLE_TYPES = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"]
const SAFELISTED = ["accept", "accept-language", "content-language", "content-type", "range"]
/** Does a cross-origin request make the browser ask permission first (a preflight OPTIONS request)? Rules from the MDN CORS guide. */
export function needsPreflight(method: string, contentType: string | null, headers: string[]): boolean {
  if (!["GET", "HEAD", "POST"].includes(method)) return true
  if (headers.some((h) => !SAFELISTED.includes(h.toLowerCase()))) return true
  return contentType !== null && !SIMPLE_TYPES.includes(contentType.split(";")[0].trim().toLowerCase())
}

// --- the origin decision ------------------------------------------------------------------------------------
export type Req = { method: string; secFetchSite: string | null; origin: string | null; referer: string | null }
export type Policy = { app: string; trusted: string[]; sameSite: "deny" | "allow"; noHeaders: "deny" | "allow" }
export type Verdict = { allow: boolean; why: string }
export const POLICY: Policy = { app: APP, trusted: [], sameSite: "deny", noHeaders: "deny" }
/** The origin part of a URL such as a Referer value, or null. A full comparison of the whole origin, never a prefix. */
export const originOf = (url: unknown): string | null => {
  const m = typeof url === "string" ? /^(https?:\/\/[^/?#]+)/.exec(url.toLowerCase()) : null
  return m ? m[1] : null
}
export function decide(r: Req, p: Policy = POLICY): Verdict {
  if (!isStateChanging(r.method)) return { allow: true, why: "safe method, nothing to protect" }
  const trusted = r.origin !== null && p.trusted.includes(r.origin)
  const s = r.secFetchSite
  if (s !== null && s !== "") {
    if (s === "same-origin") return { allow: true, why: "Sec-Fetch-Site: same-origin" }
    if (s === "none") return { allow: true, why: "Sec-Fetch-Site: none, typed by the user" }
    if (s === "same-site" && p.sameSite === "allow") return { allow: true, why: "Sec-Fetch-Site: same-site, allowed by policy" }
    if (trusted) return { allow: true, why: "trusted origin " + r.origin }
    return { allow: false, why: "Sec-Fetch-Site: " + s }
  }
  if (r.origin !== null && r.origin !== "") {
    if (r.origin === p.app) return { allow: true, why: "Origin matches" }
    if (trusted) return { allow: true, why: "trusted origin " + r.origin }
    return { allow: false, why: "Origin is " + r.origin }
  }
  if (r.referer !== null && r.referer !== "") {
    const o = originOf(r.referer)
    if (o === p.app) return { allow: true, why: "Referer is on this origin" }
    return { allow: false, why: "Referer is " + (o ?? "not a URL") }
  }
  return p.noHeaders === "allow" ? { allow: true, why: "no headers, assumed not a browser" } : { allow: false, why: "no origin information" }
}

// --- the break-it matrix --------------------------------------------------------------------------------------
export type AttackId = "form" | "get" | "sibling" | "planted"
export type DefenceId = "cookie" | "sync" | "naive" | "signed" | "origin" | "fetchmeta" | "fetchmeta-lenient"
export const ATTACKS: { id: AttackId; name: string; text: string }[] = [
  { id: "form", name: "Cross-site form POST", text: "A page on evil.example submits a hidden form: POST /transfer." },
  { id: "get", name: "GET with side effects", text: "A link on evil.example opens GET /transfer?to=mallory&amount=100. This app changes money on a GET." },
  { id: "sibling", name: "Sibling subdomain", text: "A page on blog.example.com, which the attacker controls, posts the form. It is the same site as example.com." },
  { id: "planted", name: "Planted token cookie", text: "The same sibling first sets a cookie csrf=planted for all of example.com, then posts a form that also says csrf=planted." },
]
export const DEFENCES: { id: DefenceId; name: string }[] = [
  { id: "cookie", name: "Session cookie only" },
  { id: "sync", name: "Synchronizer token" },
  { id: "naive", name: "Naive double-submit" },
  { id: "signed", name: "Signed double-submit" },
  { id: "origin", name: "Origin check" },
  { id: "fetchmeta", name: "Fetch Metadata, strict" },
  { id: "fetchmeta-lenient", name: "Fetch Metadata, same-site allowed" },
]
export type Outcome = { through: boolean; why: string }
/** Replay one attack against one defence. attr is the SameSite value of alice's cookies (the session cookie and the token cookie). */
export function simulate(attack: AttackId, defence: DefenceId, attr: SameSite): Outcome {
  const from = attack === "form" || attack === "get" ? EVIL : SIBLING
  const method = attack === "get" ? "GET" : "POST"
  const rel = relation(from, APP)
  const secFetchSite = rel
  const origin = attack === "get" ? null : from // a cross-site navigation by GET carries no Origin
  if (!cookieSent(attr, rel, method, true)) return { through: false, why: "the browser withheld the session cookie" }
  const store = new TokenStore()
  const real = store.issue(SID)
  const signed = signToken(KEY, SID, demoToken(7))
  const body = attack === "planted" ? "planted" : null // what the attacker's form says; the attacker cannot read alice's real token
  const csrfCookie = attack === "planted" ? "planted" : defence === "signed" ? signed : real // the token cookie the server sees
  const req: Req = { method, secFetchSite, origin, referer: null }
  let ok: boolean, why: string
  switch (defence) {
    case "cookie": ok = true; why = "nothing else is checked"; break
    case "sync": if (!isStateChanging(method)) { ok = true; why = "GET is not checked" } else ({ ok, why } = store.check(SID, body)); break
    case "naive": if (!isStateChanging(method)) { ok = true; why = "GET is not checked" } else ({ ok, why } = checkNaive(csrfCookie, body)); break
    case "signed": if (!isStateChanging(method)) { ok = true; why = "GET is not checked" } else ({ ok, why } = checkSigned(KEY, SID, csrfCookie, body)); break
    case "origin": ({ allow: ok, why } = decide({ ...req, secFetchSite: null })); break
    case "fetchmeta": ({ allow: ok, why } = decide(req)); break
    default: ({ allow: ok, why } = decide(req, { ...POLICY, sameSite: "allow" })); break
  }
  return { through: ok, why }
}
export const matrix = (attr: SameSite) => DEFENCES.map((d) => ATTACKS.map((a) => simulate(a.id, d.id, attr)))
