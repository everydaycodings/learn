// Sessions and cookies: a server-side session store with idle and absolute timeouts, the Set-Cookie header, a signed (stateless) cookie,
// the flag lab (which attack works against which cookie flags), the fixation lab and the probe lab. HMAC comes from lib/hmac.ts, so the page needs no Node modules.
// Time is always a number of seconds passed in, so every output can be reproduced.
import { fromHex, fromText, hmacSha256, sameTag, toHex, type Bytes } from "./hmac.ts"

export const IDLE = 1800 // 30 minutes without use
export const ABSOLUTE = 28800 // 8 hours since login, however busy the user is
export const NAME = "__Host-sid"
export const USER = "alice"

// --- ids ----------------------------------------------------------------------------------------------------
/** The n-th pretend-random id: 16 bytes written as 32 hex characters. A real server uses a secure random generator instead. */
export function demoId(n: number): string {
  let s = ""
  for (let j = 0; j < 16; j++) s += ((n * 37 + j * 11 + 5) % 256).toString(16).padStart(2, "0")
  return s
}
export const demoIds = () => { let n = 0; return () => demoId(++n) }
export const wellFormed = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{32}$/.test(id)
export const short = (id: string) => id.slice(0, 6) + "…"
/** Chance that one blind guess hits a live session: live sessions over 2^128 possible ids. */
export const guessOdds = (live: number) => live / 2 ** 128

// --- the store ----------------------------------------------------------------------------------------------
export type Cfg = { idle: number; absolute: number }
type Row = { user: string; created: number; seen: number } // user "" means nobody has logged in yet
export class Store {
  rows = new Map<string, Row>()
  cfg: Cfg
  private newId: () => string
  constructor(cfg: Cfg = { idle: IDLE, absolute: ABSOLUTE }, newId: () => string = demoIds()) { this.cfg = cfg; this.newId = newId }
  create(user: string, now: number): string {
    const id = this.newId()
    this.rows.set(id, { user, created: now, seen: now })
    return id
  }
  /** The user behind an id, or null. Anything that is not a live id gives null. */
  lookup(id: unknown, now: number): string | null {
    if (!wellFormed(id)) return null
    const r = this.rows.get(id)
    if (!r) return null
    if (now - r.seen >= this.cfg.idle || now - r.created >= this.cfg.absolute) { this.rows.delete(id); return null }
    r.seen = now
    return r.user
  }
  /** New id, same session. The absolute clock keeps running: created is copied, not reset. */
  rotate(id: unknown, now: number): string | null {
    const user = this.lookup(id, now)
    if (user === null) return null
    const old = this.rows.get(id as string)!
    this.rows.delete(id as string)
    const n = this.newId()
    this.rows.set(n, { user, created: old.created, seen: now })
    return n
  }
  /** Login: whatever id came in is destroyed, and a brand new session starts. */
  login(oldId: unknown, user: string, now: number): string {
    this.destroy(oldId)
    return this.create(user, now)
  }
  /** The mistake behind fixation: attach the user to the id the browser brought. */
  adopt(id: string, user: string): void { const r = this.rows.get(id); if (r) r.user = user }
  destroy(id: unknown): void { if (typeof id === "string") this.rows.delete(id) }
  /** Log out everywhere: every session of one user. Returns how many were removed. */
  destroyAll(user: string): number {
    let n = 0
    for (const [id, r] of this.rows) if (r.user === user) { this.rows.delete(id); n++ }
    return n
  }
}

// --- the Set-Cookie header ----------------------------------------------------------------------------------
export type SameSite = "Strict" | "Lax" | "None"
export type CookieOpts = { maxAge?: number; path?: string; domain?: string; secure?: boolean; httpOnly?: boolean; sameSite?: SameSite }
export const REFUSED = {
  name: "bad cookie name",
  value: "bad cookie value",
  host: "__Host- needs Secure, Path=/ and no Domain",
  none: "SameSite=None needs Secure",
  age: "bad Max-Age",
}
/** Build a Set-Cookie header value. Throws a short message when the cookie would be unsafe or ignored by browsers. */
export function setCookie(name: string, value: string, o: CookieOpts): string {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error(REFUSED.name)
  if (!/^[A-Za-z0-9._~+/=-]*$/.test(value)) throw new Error(REFUSED.value)
  if (o.maxAge !== undefined && !(Number.isInteger(o.maxAge) && o.maxAge >= 0)) throw new Error(REFUSED.age)
  if (name.startsWith("__Host-") && !(o.secure && o.path === "/" && !o.domain)) throw new Error(REFUSED.host)
  if (o.sameSite === "None" && !o.secure) throw new Error(REFUSED.none)
  let h = `${name}=${value}`
  if (o.maxAge !== undefined) h += `; Max-Age=${o.maxAge}`
  if (o.domain) h += `; Domain=${o.domain}`
  if (o.path) h += `; Path=${o.path}`
  if (o.secure) h += "; Secure"
  if (o.httpOnly) h += "; HttpOnly"
  if (o.sameSite) h += `; SameSite=${o.sameSite}`
  return h
}
export const SESSION_OPTS: CookieOpts = { maxAge: ABSOLUTE, path: "/", secure: true, httpOnly: true, sameSite: "Lax" }
export const sessionHeader = (id: string) => setCookie(NAME, id, SESSION_OPTS)
/** The header that removes the cookie: same name, path and domain, Max-Age=0. */
export const logoutHeader = () => setCookie(NAME, "", { ...SESSION_OPTS, maxAge: 0 })

// --- a signed cookie (no store) -----------------------------------------------------------------------------
export const KEY: Bytes = fromText("example.com demo key, not a secret")
export const hmacHex = (key: Bytes, msg: string) => toHex(hmacSha256(key, fromText(msg)))
export const signCookie = (user: string, expires: number, key: Bytes = KEY) => `${user}.${expires}.${hmacHex(key, `${user}.${expires}`)}`
export type Why = "ok" | "malformed" | "tampered" | "expired"
/** Check a signed cookie. The signature is checked first and in constant time, then the expiry. */
export function verifyWhy(value: string, now: number, key: Bytes = KEY): { user: string | null; why: Why } {
  const b = value.lastIndexOf("."), a = value.lastIndexOf(".", b - 1)
  if (a < 1) return { user: null, why: "malformed" }
  const user = value.slice(0, a), exp = value.slice(a + 1, b), mac = value.slice(b + 1)
  if (!/^[0-9]+$/.test(exp) || !/^[0-9a-f]{64}$/.test(mac)) return { user: null, why: "malformed" }
  if (!sameTag(fromHex(hmacHex(key, `${user}.${exp}`)), fromHex(mac))) return { user: null, why: "tampered" }
  if (now >= Number(exp)) return { user: null, why: "expired" }
  return { user, why: "ok" }
}
export const verifyCookie = (value: string, now: number, key: Bytes = KEY) => verifyWhy(value, now, key).user

// --- flag lab -----------------------------------------------------------------------------------------------
export type Flags = { httpOnly: boolean; secure: boolean; host: boolean; sameSite: SameSite }
export type AttackId = "xssRead" | "xssAct" | "sniff" | "csrfPost" | "csrfLink" | "plant"
export const ATTACKS: { id: AttackId; name: string; how: string }[] = [
  { id: "xssRead", name: "Steal the cookie with a script", how: "A script that an attacker managed to run inside an example.com page reads document.cookie and sends it away." },
  { id: "xssAct", name: "Use the cookie from the same script", how: "The same script does not read the cookie. It just sends requests to example.com, and the browser attaches the cookie." },
  { id: "sniff", name: "Read it off café wifi", how: "Alice's browser makes one request over plain http. Anyone on the same wifi can read it." },
  { id: "csrfPost", name: "A form on evil.com posts to example.com", how: "A page on evil.com submits a hidden POST form to example.com/transfer while Alice is logged in." },
  { id: "csrfLink", name: "A link on evil.com opens example.com/delete", how: "Alice clicks a link on evil.com that loads example.com/delete in her browser. The site, wrongly, deletes on a GET request." },
  { id: "plant", name: "A sibling site plants its own cookie", how: "An attacker who controls blog.example.com sets a cookie named __Host-sid or sid for the whole of example.com, with a session id they chose." },
]
/** Does the attack still work with these flags? `why` says which flag decides it. */
export const isSecure = (f: Flags) => f.secure || f.host || f.sameSite === "None" // the header builder insists on Secure for these two
export function attackWorks(f: Flags, id: AttackId): { works: boolean; why: string } {
  switch (id) {
    case "xssRead": return f.httpOnly ? { works: false, why: "HttpOnly hides the cookie from scripts." } : { works: true, why: "Without HttpOnly, document.cookie returns it." }
    case "xssAct": return { works: true, why: "No cookie flag stops this. The script never needs to see the cookie. Fix the XSS hole itself." }
    case "sniff": return isSecure(f) ? { works: false, why: "With Secure the browser never sends the cookie over http." } : { works: true, why: "Without Secure the cookie travels in clear text on any http request." }
    case "csrfPost": return f.sameSite === "None" ? { works: true, why: "SameSite=None sends the cookie on requests from other sites." } : { works: false, why: `SameSite=${f.sameSite} keeps the cookie off a cross-site POST.` }
    case "csrfLink": return f.sameSite === "Strict" ? { works: false, why: "Strict keeps the cookie off every cross-site request, even a click on a link." } : { works: true, why: `SameSite=${f.sameSite} sends the cookie on a click that opens the page. Never change anything on a GET.` }
    case "plant": return f.host ? { works: false, why: "The __Host- prefix makes browsers refuse a cookie that carries a Domain, so a sibling cannot set it." } : { works: true, why: "A cookie without the prefix can be set from a sibling with Domain=example.com, and it replaces Alice's." }
  }
}
export function flagHeader(f: Flags): string {
  return setCookie(f.host ? NAME : "sid", "a1b2c3", { maxAge: ABSOLUTE, path: "/", secure: isSecure(f), httpOnly: f.httpOnly, sameSite: f.sameSite })
}

// --- fixation lab -------------------------------------------------------------------------------------------
export type FixStep = { who: "attacker" | "alice" | "server"; text: string }
export function fixationRun(rotate: boolean): { steps: FixStep[]; attackerIn: boolean; planted: string; final: string } {
  const s = new Store(undefined, demoIds())
  const steps: FixStep[] = []
  const planted = s.create("", 0)
  steps.push({ who: "attacker", text: `Visits example.com and gets an anonymous session with id ${short(planted)}. Nobody is logged in to it.` })
  steps.push({ who: "attacker", text: `Plants ${short(planted)} in Alice's browser, for example from a sibling site.` })
  const final = rotate ? s.login(planted, USER, 60) : (s.adopt(planted, USER), planted)
  steps.push({ who: "alice", text: `Logs in with her password, sending the cookie ${short(planted)}.` })
  steps.push({ who: "server", text: rotate ? `Destroys ${short(planted)}, creates ${short(final)} for alice and sends that.` : `Finds ${short(planted)} and writes alice into it. The id stays the same.` })
  const got = s.lookup(planted, 120)
  steps.push({ who: "attacker", text: `Sends a request with ${short(planted)}. The server says: ${got === null ? "unknown, not logged in" : got === "" ? "anonymous" : "this is " + got}.` })
  return { steps, attackerIn: got === USER, planted, final }
}

// --- probe lab: five stores that look safe -----------------------------------------------------------------
export type Variant = { id: string; name: string; flaw: string }
export const VARIANTS: Variant[] = [
  { id: "plain", name: "Sessions in a plain object", flaw: "rows[id] also finds names every object has, such as constructor." },
  { id: "cleanup", name: "Expiry left to a cleanup job", flaw: "lookup never looks at the clock. A job that runs now and then removes old rows, so until it runs they still work." },
  { id: "prefix", name: "Lookup by start of the id", flaw: "startsWith finds a row for a short id, and the empty string is the start of every id." },
  { id: "reset", name: "Rotation restarts the clock", flaw: "rotate copies the id to a new row but sets created to now, so the absolute limit never arrives." },
  { id: "idleonly", name: "Idle timeout only", flaw: "No absolute limit, so a session that is used every few minutes lives for ever." },
  { id: "ours", name: "The store from this lesson", flaw: "" },
]
type Loose = { create(user: string, now: number): string; lookup(id: string, now: number): string | null; rotate(id: string, now: number): string | null }
function loose(v: string): Loose {
  const next = demoIds()
  const cfg = { idle: IDLE, absolute: ABSOLUTE }
  const rows: Record<string, Row> = {}
  const map = new Map<string, Row>()
  const get = (id: string): Row | undefined => {
    if (v === "plain") return rows[id]
    if (v === "prefix") { for (const [k, r] of map) if (k.startsWith(id)) return r; return undefined }
    return map.get(id)
  }
  const put = (id: string, r: Row) => { if (v === "plain") rows[id] = r; else map.set(id, r) }
  const del = (id: string) => { if (v === "plain") delete rows[id]; else map.delete(id) }
  return {
    create(user, now) { const id = next(); put(id, { user, created: now, seen: now }); return id },
    lookup(id, now) {
      const r = get(id)
      if (!r) return null
      if (v === "plain" && !Object.hasOwn(rows, id)) return String(r.user) // an inherited name: found, and not even a row (left alone so the check cannot change Object)
      if (v !== "cleanup" && now - r.seen >= cfg.idle) { del(id); return null }
      if (v !== "cleanup" && v !== "idleonly" && now - r.created >= cfg.absolute) { del(id); return null }
      r.seen = now
      return String(r.user) // a plain-object store hands back whatever it found
    },
    rotate(id, now) {
      const user = this.lookup(id, now)
      if (user === null) return null
      const old = get(id)!
      del(id)
      const n = next()
      put(n, { user, created: v === "reset" ? now : old.created, seen: now })
      return n
    },
  }
}
function strict(): Loose {
  const s = new Store()
  return { create: (u, t) => s.create(u, t), lookup: (i, t) => s.lookup(i, t), rotate: (i, t) => s.rotate(i, t) }
}
export type Probe = { id: string; name: string; run: (s: Loose) => string | null }
const REAL_BUSY = 27600 // the last request in the keep-alive probes, 1300 s before the probe, so the idle limit is not what stops it
export const PROBES: Probe[] = [
  { id: "fresh", name: "Alice's own id, ten minutes after login", run: (s) => s.lookup(s.create(USER, 0), 600) },
  { id: "idle", name: "Alice's id after 31 minutes of silence", run: (s) => s.lookup(s.create(USER, 0), 1860) },
  { id: "busy", name: "Alice's id, used every 20 minutes, after 8 hours and 1 minute", run: (s) => { const id = s.create(USER, 0); for (let t = 1200; t <= REAL_BUSY; t += 1200) s.lookup(id, t); return s.lookup(id, ABSOLUTE + 100) } },
  { id: "rotated", name: "The same, but rotating the id every 20 minutes", run: (s) => { let id = s.create(USER, 0); for (let t = 1200; t <= REAL_BUSY; t += 1200) id = s.rotate(id, t)!; return s.lookup(id, ABSOLUTE + 100) } },
  { id: "empty", name: "An empty id", run: (s) => { s.create(USER, 0); return s.lookup("", 10) } },
  { id: "short", name: "The first 8 characters of Alice's id", run: (s) => s.lookup(s.create(USER, 0).slice(0, 8), 10) },
  { id: "unknown", name: "A well-formed id nobody was given", run: (s) => { s.create(USER, 0); return s.lookup("0".repeat(32), 10) } },
  { id: "proto", name: "The name constructor", run: (s) => { s.create(USER, 0); return s.lookup("constructor", 10) } },
]
/** What should happen, by probe. */
export const EXPECT: Record<string, string | null> = { fresh: USER, idle: null, busy: null, rotated: null, empty: null, short: null, unknown: null, proto: null }
export function probeRun(variant: string, probe: string): { got: string | null; fooled: boolean } {
  const p = PROBES.find((x) => x.id === probe)!
  const got = p.run(variant === "ours" ? strict() : loose(variant))
  return { got, fooled: got !== EXPECT[probe] }
}
