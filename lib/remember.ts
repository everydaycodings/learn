// Remember me: a long-lived login cookie that is split into a selector (to find the row) and a validator (the secret, stored only as a SHA-256 hash).
// Every use rotates the validator; an old validator coming back means the cookie was copied. Time is always a number of seconds passed in,
// and the "random" bytes are fixed demo bytes, so every output can be reproduced. A real server uses the secure random generator.
import { fromText, sameTag, sha256, toHex, fromHex } from "./hmac.ts"

export const DAY = 86400
export const LIFETIME = 30 * DAY // 2,592,000 seconds: the remember cookie lasts 30 days from the login that made it
export const GRACE = 10 // seconds in which the validator that was just replaced is still forgiven (two tabs, one click)
export const NAME = "__Host-remember"
export const USER = "alice"
export const FRESH = 300 // a password typed within the last 5 minutes counts as "just now" (this lesson's choice, not a standard)

// --- the cookie ---------------------------------------------------------------------------------------------
/** A pretend-random hex string of len bytes. A real server uses the operating system's secure random generator instead. */
export function demoHex(n: number, len: number): string {
  let s = ""
  for (let j = 0; j < len; j++) {
    let h = Math.imul(n * 7919 + j * 104729 + 1, 2654435761)
    h = Math.imul(h ^ (h >>> 15), 2246822519)
    s += ((h >>> 24) & 255).toString(16).padStart(2, "0")
  }
  return s
}
export const demoRand = () => { let n = 0; return (len: number) => demoHex(++n, len) }
export const selectorOf = (value: string) => value.split(":")[0]
export const short = (hex: string) => hex.slice(0, 6) + "…"
/** Cookie value: 12 hex characters (the selector), a colon, 64 hex characters (the validator). Anything else is refused. */
export function parse(value: unknown): { selector: string; validator: string } | null {
  if (typeof value !== "string" || !/^[0-9a-f]{12}:[0-9a-f]{64}$/.test(value)) return null
  const [selector, validator] = value.split(":")
  return { selector, validator }
}
export const hashValidator = (validator: string) => toHex(sha256(fromText(validator)))
const sameHex = (a: string, b: string) => sameTag(fromHex(a), fromHex(b))
/** The header that stores the remember cookie, or removes it when the value is empty. */
export function rememberHeader(value: string, maxAge: number = LIFETIME): string {
  if (value !== "" && !parse(value)) throw new Error("bad cookie value")
  return `${NAME}=${value}; Max-Age=${value === "" ? 0 : maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`
}

// --- the store ----------------------------------------------------------------------------------------------
export type Cfg = { rotate: boolean; grace: number; life: number }
export const DEFAULT: Cfg = { rotate: true, grace: GRACE, life: LIFETIME }
export type Row = { user: string; device: string; hash: string; prev: string; rotatedAt: number; created: number; expires: number; lastUsed: number }
export type Why = "ok" | "race" | "malformed" | "unknown" | "expired" | "theft"
export type Result = { user: string | null; cookie: string | null; why: Why }
export type Device = { selector: string; device: string; created: number; lastUsed: number; expires: number }

export class Store {
  rows = new Map<string, Row>()
  cfg: Cfg
  private rand: (len: number) => string
  constructor(cfg: Partial<Cfg> = {}, rand: (len: number) => string = demoRand()) { this.cfg = { ...DEFAULT, ...cfg }; this.rand = rand }

  /** Remember this device: a new selector and validator. The row keeps only the hash of the validator. Returns the cookie value. */
  issue(user: string, device: string, now: number): string {
    const selector = this.rand(6), validator = this.rand(32)
    this.rows.set(selector, { user, device, hash: hashValidator(validator), prev: "", rotatedAt: now, created: now, expires: now + this.cfg.life, lastUsed: now })
    return `${selector}:${validator}`
  }

  /** Turn a cookie into a login. cookie is the new value to store when the validator rotated, otherwise null. */
  redeem(value: unknown, now: number): Result {
    const no = (why: Why): Result => ({ user: null, cookie: null, why })
    const p = parse(value)
    if (!p) return no("malformed")
    const row = this.rows.get(p.selector)
    if (!row) return no("unknown")
    const h = hashValidator(p.validator)
    if (sameHex(h, row.hash)) {
      if (now >= row.expires) { this.rows.delete(p.selector); return no("expired") }
      row.lastUsed = now
      if (!this.cfg.rotate) return { user: row.user, cookie: null, why: "ok" }
      const validator = this.rand(32)
      row.prev = row.hash
      row.hash = hashValidator(validator)
      row.rotatedAt = now
      return { user: row.user, cookie: `${p.selector}:${validator}`, why: "ok" }
    }
    // A known selector with the wrong validator. The one just replaced is forgiven for a few seconds (two tabs), without a new cookie.
    if (row.prev !== "" && sameHex(h, row.prev) && now - row.rotatedAt <= this.cfg.grace && now < row.expires) {
      row.lastUsed = now
      return { user: row.user, cookie: null, why: "race" }
    }
    this.rows.delete(p.selector) // an old or invented validator: assume the cookie was copied, and end this device's remember token
    return no("theft")
  }

  /** The devices page: this user's remembered devices, most recently used first. Never shows a validator or a hash. */
  devices(user: string): Device[] {
    const out: Device[] = []
    for (const [selector, r] of this.rows) if (r.user === user) out.push({ selector, device: r.device, created: r.created, lastUsed: r.lastUsed, expires: r.expires })
    return out.sort((a, b) => b.lastUsed - a.lastUsed || (a.selector < b.selector ? -1 : 1))
  }
  /** Revoke one device. Only a row that belongs to this user can be revoked by this user. */
  revoke(user: string, selector: unknown): boolean {
    if (typeof selector !== "string" || this.rows.get(selector)?.user !== user) return false
    return this.rows.delete(selector)
  }
  /** Revoke every remembered device of a user, except the one named (the device that is asking). Returns how many were removed. */
  revokeAll(user: string, keep?: string): number {
    let n = 0
    for (const [selector, r] of this.rows) if (r.user === user && selector !== keep) { this.rows.delete(selector); n++ }
    return n
  }
  /** A password change ends every remembered device, the one that changed it included: it gets a fresh token afterwards. */
  changePassword(user: string): number { return this.revokeAll(user) }
}

// --- thirty days: alice, and a thief with a copy ------------------------------------------------------------
export type Cell = { day: number; alice: "remembered" | "password"; thief: "none" | "in" | "caught" | "locked out" }
export const COPY_DAY = 9 // the thief copies the cookie on this day, right after alice's visit
export const THIEF_DAYS = [10, 15, 20, 25, 30]
/** Alice opens her laptop at 09:00 every day. Her short session is long gone, so each visit redeems the remember cookie.
 *  The thief copied the cookie on day 9 and comes back on days 10, 15, ... at 08:00 (before alice) or 20:00 (after her). */
export function simulate(rotate: boolean, thiefFirst: boolean): Cell[] {
  const s = new Store({ rotate })
  let alice = s.issue(USER, "alice's laptop", 0 * DAY + 9 * 3600)
  let thief = ""
  const cells: Cell[] = []
  for (let day = 1; day <= 30; day++) {
    const cell: Cell = { day, alice: "remembered", thief: "none" }
    const thiefAt = day * DAY + (thiefFirst ? 8 : 20) * 3600
    const aliceAt = day * DAY + 9 * 3600
    const visitThief = () => {
      if (!THIEF_DAYS.includes(day)) return
      const r = s.redeem(thief, thiefAt)
      if (r.cookie) thief = r.cookie
      cell.thief = r.user ? "in" : r.why === "theft" ? "caught" : "locked out"
    }
    const visitAlice = () => {
      const r = s.redeem(alice, aliceAt)
      if (r.cookie) alice = r.cookie
      if (!r.user) { cell.alice = "password"; alice = s.issue(USER, "alice's laptop", aliceAt) }
    }
    if (thiefFirst) { visitThief(); visitAlice() } else { visitAlice(); visitThief() }
    if (day === COPY_DAY) thief = alice
    cells.push(cell)
  }
  return cells
}

// --- two tabs ------------------------------------------------------------------------------------------------
/** Two requests carry the same cookie, gap seconds apart. Returns what each one got. */
export function race(gap: number, grace: number = GRACE): [Result, Result] {
  const s = new Store({ grace })
  const c = s.issue(USER, "alice's laptop", 0)
  return [s.redeem(c, 100), s.redeem(c, 100 + gap)]
}

// --- a database leak -----------------------------------------------------------------------------------------
/** The thief has a copy of the whole table. With hashes stored, what can he do with it? With the plain validators stored, what could he do? */
export function leak() {
  const s = new Store()
  const cookie = s.issue(USER, "alice's laptop", 0)
  const [selector] = cookie.split(":")
  const row = s.rows.get(selector)!
  const plain = new Map([[selector, cookie.split(":")[1]]]) // the design that stores the validator as it is
  const asHash = s.redeem(`${selector}:${row.hash}`, 60) // the table value used as if it were the cookie
  return { selector, hash: row.hash, plainWorks: plain.get(selector) === cookie.split(":")[1], hashedWorks: asHash.user !== null, hashedWhy: asHash.why }
}

// --- re-authentication ---------------------------------------------------------------------------------------
export type Via = "password" | "remember"
export type Action = "read inbox" | "change password" | "change email" | "pay"
export const SENSITIVE: Action[] = ["change password", "change email", "pay"]
/** A login that came from the remember cookie, or from a password typed long ago, may read. A sensitive action wants a password typed in the last FRESH seconds. */
export function allowed(action: Action, via: Via, ageSeconds: number): "allow" | "ask for the password" {
  if (!SENSITIVE.includes(action)) return "allow"
  return via === "password" && ageSeconds <= FRESH ? "allow" : "ask for the password"
}
