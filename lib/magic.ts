// Magic links and email codes: make a token, keep only its hash, confirm it once, on the right device, in time. Also six-digit codes with a tries limit, a send limit and a safe "next" address.
// SHA-256 and HMAC come from lib/sha256.ts and lib/hmac.ts, so the page needs no Node modules. Time is a number of seconds passed in; random bytes are passed in too, so every output can be reproduced.
import { fromText, sha256, toHex } from "./sha256.ts"
import { hmacSha256 } from "./hmac.ts"

export const ALICE = "alice@example.com"
export const MALLORY = "mallory@example.net"
export const USERS = [ALICE, "bob@example.com", MALLORY]
export const TOKEN_BYTES = 32 // 256 bits, 64 hex characters
export const TTL = 600 // a link or code works for 10 minutes
export const MAX_ACTIVE = 3 // unused, unexpired links one account may hold
export const CODE_DIGITS = 6
export const CODE_TRIES = 5
export const SEND_LIMIT = 3 // mails per address in one window
export const SEND_WINDOW = 3600
export const GENERIC = "If that address has an account, we sent a link."
export const SERVER_KEY = "magic-demo-key" // lives in server config, never in the table

export const hex = (bytes: number[]): string => bytes.map((b) => b.toString(16).padStart(2, "0")).join("")

/** The n-th pretend-random token, 32 bytes. A real server takes the bytes from a secure random generator instead. */
export const pretend = (n: number): number[] => Array.from({ length: TOKEN_BYTES }, (_, j) => (n * 53 + j * 29 + 11) % 256)
export const tokenFrom = (bytes: number[]): string => hex(bytes)
/** What the server keeps for a token: SHA-256 of its text. The token has 256 bits, so no slow hash is needed. */
export const hashToken = (token: string): string => toHex(sha256(fromText(token)))

/** Compare two texts without stopping at the first difference. */
export function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export type Row = { user: string; hash: string; device: string; expires: number; used: boolean }
export type Why = "ok" | "unknown" | "used" | "expired" | "device"
export type Verdict = { ok: boolean; why: Why; user?: string }

export class LinkStore {
  rows: Row[] = []
  mails: { to: string; token: string }[] = []
  bind: boolean // the link only works in the browser that asked for it
  constructor(bind = true) { this.bind = bind }

  /** Always answers the same text, whether or not the address has an account. `token` is made by the caller from random bytes. */
  request(email: string, device: string, token: string, now: number): string {
    if (!USERS.includes(email)) return GENERIC
    const live = this.rows.filter((r) => r.user === email && !r.used && now < r.expires)
    if (live.length >= MAX_ACTIVE) this.rows.splice(this.rows.indexOf(live[0]), 1) // the oldest live link goes
    this.rows.push({ user: email, hash: hashToken(token), device, expires: now + TTL, used: false })
    this.mails.push({ to: email, token })
    return GENERIC
  }

  /** A link opened with GET: shows a page with a button, changes nothing. */
  preview(token: string): string {
    return token === "" ? "unknown" : "confirm page"
  }

  /** The button: POST. Checks in this order: found, used, expired, device. A wrong device does not use the link up. */
  confirm(token: string, device: string, now: number): Verdict {
    const row = this.rows.find((r) => sameText(r.hash, hashToken(token)))
    if (!row) return { ok: false, why: "unknown" }
    if (row.used) return { ok: false, why: "used" }
    if (now >= row.expires) return { ok: false, why: "expired" }
    if (this.bind && !sameText(row.device, device)) return { ok: false, why: "device" }
    row.used = true // ponytail: a real table does this as one UPDATE ... WHERE used = false, so two clicks cannot both win
    return { ok: true, why: "ok", user: row.user }
  }

  /** The mistake: a GET that signs in. Whoever fetches the link first, a mail scanner included, uses it up. */
  getSignsIn(token: string, device: string, now: number): Verdict {
    return this.confirm(token, device, now)
  }
}

// --- six-digit codes ---------------------------------------------------------------------------------
/** Four bytes, as a number, modulo 10^6, written with leading zeros. The bias of the modulo is under 0.0003 percent. */
export function codeFrom(b: number[]): string {
  const n = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0
  return String(n % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0")
}
/** A code has only 10^6 values, so a plain hash is cracked at once. A keyed hash (HMAC) with a key outside the table is not. */
export const macCode = (user: string, code: string): string => toHex(hmacSha256(fromText(SERVER_KEY), fromText(`${user}|${code}`)))
export const plainCode = (user: string, code: string): string => toHex(sha256(fromText(`${user}|${code}`)))

export class CodeStore {
  row: { user: string; mac: string; expires: number; tries: number; used: boolean } | null = null
  issue(user: string, bytes: number[], now: number): string {
    const code = codeFrom(bytes)
    this.row = { user, mac: macCode(user, code), expires: now + TTL, tries: 0, used: false }
    return code
  }
  check(user: string, guess: string, now: number): string {
    const r = this.row
    if (!r || r.user !== user) return "unknown"
    if (r.used) return "already used"
    if (now >= r.expires) return "expired"
    if (r.tries >= CODE_TRIES) return "locked"
    if (sameText(r.mac, macCode(user, guess))) { r.used = true; return `signed in as ${user}` }
    r.tries++
    return r.tries >= CODE_TRIES ? "wrong, locked" : `wrong, ${CODE_TRIES - r.tries} left`
  }
}
/** Chance that a guesser wins: tries out of the number of codes with that many digits. */
export const guessChance = (digits: number, tries: number): number => tries / 10 ** digits

export class SendLimiter {
  times: number[] = []
  allow(now: number): boolean {
    this.times = this.times.filter((t) => now - t < SEND_WINDOW)
    if (this.times.length >= SEND_LIMIT) return false
    this.times.push(now)
    return true
  }
}

/** Where to go after sign-in. Only a path on this site: starts with one slash, then not a slash or backslash, no control characters. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 200) return "/"
  if (next[0] !== "/" || next[1] === "/" || next[1] === "\\") return "/"
  for (let i = 0; i < next.length; i++) if (next.charCodeAt(i) < 0x20 || next.charCodeAt(i) === 0x7f) return "/"
  return next
}
