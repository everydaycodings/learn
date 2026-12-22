// A password login, written to be read: what to accept at sign-up, the stored record, a sign-in that tells nothing,
// throttling, reset tokens, and a small server to attack. PBKDF2 itself comes from lib/password.ts (checked there against RFC 7914 vectors).
import { fromHex, fromText, pbkdf2, sameBytes, sha256, toHex, BLOCKLIST, MIN_SINGLE, type Bytes } from "./password.ts"

export type { Bytes }
export { fromHex, fromText, toHex }

// --- the numbers ------------------------------------------------------------------------------------------------
export const ITER = 600_000 // OWASP Password Storage Cheat Sheet: PBKDF2-HMAC-SHA256 at 600,000 iterations
export const OLD_ITER = 100_000 // what an account made years ago may still be stored at (the lesson's example)
export const DEMO_ITER = 500 // what the figures in the browser use, so a hash takes a blink, not a second
export const LAB_ITER = 8 // what the break-it lab really computes; its work counters report the nominal cost
export const MAX_LEN = 128 // longest password we accept, in characters: more than NIST's 64, but not unlimited
export const SALT_BYTES = 16

// --- sign-up: what to accept --------------------------------------------------------------------------------------
/** Unicode NFC, as NIST SP 800-63B-4 asks. "é" typed as one letter or as e plus an accent must be the same password. */
export const normalize = (password: string) => password.normalize("NFC")

/** "ok", or the reason a new password is refused. Length counts characters after normalising. No composition rules. */
export function checkNew(password: string): string {
  const p = normalize(password)
  const n = [...p].length
  if (n > MAX_LEN) return `too long: ${n} of at most ${MAX_LEN} characters`
  if (n < MIN_SINGLE) return `too short: ${n} of at least ${MIN_SINGLE} characters`
  if (BLOCKLIST.includes(p.toLowerCase())) return "on the blocklist of known passwords"
  return "ok"
}

/** The old composition rule: a capital, a digit and a symbol. NIST says a verifier SHALL NOT impose rules like it. Shown only to compare. */
export const oldRule = (password: string): boolean => /[A-Z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)

// --- storage: one record per user ----------------------------------------------------------------------------------
export type Rec = { algo: string; iter: number; salt: string; hash: string }
const ALGO = "pbkdf2-sha256"

export const hashPassword = (password: string, saltHex: string, iter: number): string => toHex(pbkdf2(fromText(normalize(password)), fromHex(saltHex), iter, 32))
export const formatRecord = (r: Rec) => `$${r.algo}$i=${r.iter}$${r.salt}$${r.hash}`
export const makeRecord = (password: string, saltHex: string, iter: number): string => formatRecord({ algo: ALGO, iter, salt: saltHex, hash: hashPassword(password, saltHex, iter) })

export function parseRecord(rec: string): Rec | null {
  const m = /^\$([a-z0-9-]+)\$i=(\d+)\$([0-9a-f]+)\$([0-9a-f]+)$/.exec(rec)
  return m ? { algo: m[1], iter: +m[2], salt: m[3], hash: m[4] } : null
}

/** Recompute from the typed password with the record's own salt and cost, then compare every byte. */
export function verifyRecord(rec: string, password: string): boolean {
  const r = parseRecord(rec)
  if (!r || r.algo !== ALGO) return false
  return sameBytes(fromHex(hashPassword(password, r.salt, r.iter)), fromHex(r.hash))
}

/** True when the record was made at a lower cost (or by another algorithm) than today's. Checked after a good password, never before. */
export function needsUpgrade(rec: string, iter: number = ITER): boolean {
  const r = parseRecord(rec)
  return !r || r.algo !== ALGO || r.iter < iter
}

// --- the running example: alice at example.com ---------------------------------------------------------------------
export const ALICE = {
  email: "alice@example.com",
  password: "violet-teapot-marsh-47",
  salt: "9c1f4a7be3052d86a41c7e90b5d3f268",
  // PBKDF2-HMAC-SHA256, 600,000 iterations, 32 bytes; computed with node:crypto and re-checked in login.check.ts
  hash: "12659f437daa976f4537971497443fc07cacc7048bf5cd74da45d6adc59ea5f6",
}
export const ALICE_RECORD = formatRecord({ algo: ALGO, iter: ITER, salt: ALICE.salt, hash: ALICE.hash })

/** Salts for the sign-up figure: "new salt" walks this list, so a page renders the same on the server and in the browser. */
export const DEMO_SALTS = ["9c1f4a7be3052d86a41c7e90b5d3f268", "3ab8d05e71c4926f08e5b7a1d4c3962e", "e7061c9a4d83b25f70a1c8e3594b6d0f", "51d9a2e8f0b74c36a98d1e5703c2b64a"]

// --- sign-in: how much work a login does ------------------------------------------------------------------------------
/** Hash iterations one sign-in attempt spends. stored = the account's cost, or null for a name that does not exist. */
export function workFor(stored: number | null, opts: { dummy: boolean; pad: boolean }, current: number = ITER): number {
  if (stored === null) return opts.dummy ? current : 0 // a hash of nothing, at today's cost, or the quick exit
  return opts.pad ? stored + Math.max(0, current - stored) : stored // top an old, cheap account up to today's cost
}

// --- throttling and lockout ------------------------------------------------------------------------------------------------
export const FREE_TRIES = 5 // failures before any delay
export const LOCK_SECONDS = 600 // the ten minutes in OWASP's lockout example
export const DELAY_CAP = 3600 // the longest wait we ever ask for: one hour

/** Seconds to wait before the next try, after this many failures in a row: none for the free ones, then 1, 2, 4, 8 ... up to the cap. */
export const delayAfter = (fails: number): number => (fails < FREE_TRIES ? 0 : Math.min(DELAY_CAP, 2 ** (fails - FREE_TRIES)))

/** Guesses a patient attacker gets at one account within a time, if the site does nothing, locks for ten minutes, or doubles the wait. */
export function guessesWithin(seconds: number, mode: "none" | "lockout" | "backoff", perSecond = 10): number {
  if (mode === "none") return Math.floor(seconds * perSecond) + 1
  if (mode === "lockout") return FREE_TRIES * (Math.floor(seconds / LOCK_SECONDS) + 1)
  let t = 0
  let n = FREE_TRIES // the free tries come at once
  for (;;) {
    t += delayAfter(n)
    if (t > seconds) return n
    n++
  }
}

// --- password reset tokens -----------------------------------------------------------------------------------------------------
export const RESET_TTL = 900 // 15 minutes, our choice: OWASP says "an appropriate period" and gives no number
export const RESET_TOKEN = "b3e1a97f2c5d084a6e19f7b3d2c80a45e6f1973b4d5a82c0e7f31b96a4c8d250" // 32 random bytes as hex, then what is mailed
export type Reset = { hash: string; expires: number; used: boolean }
export const tokenHash = (token: string): string => toHex(sha256(fromText(token)))
/** What the database keeps: the hash of the token, an expiry, and a used flag. The token itself goes only in the email. */
export const issueReset = (token: string, now: number): Reset => ({ hash: tokenHash(token), expires: now + RESET_TTL, used: false })
export function redeem(r: Reset, offered: string, now: number): "ok" | "wrong token" | "used" | "expired" {
  if (!sameBytes(fromHex(tokenHash(offered)), fromHex(r.hash))) return "wrong token"
  if (r.used) return "used"
  if (now > r.expires) return "expired"
  return "ok"
}

// --- the server to attack (break-it lab) ----------------------------------------------------------------------------------------
export type Fixes = { same: boolean; dummy: boolean; pad: boolean; throttle: boolean }
export const NAIVE: Fixes = { same: false, dummy: false, pad: false, throttle: false }
type Account = { name: string; password: string; iter: number; salt: string }
export const ACCOUNTS: Account[] = [
  { name: "alice", password: ALICE.password, iter: ITER, salt: ALICE.salt },
  { name: "bob", password: "sunshine", iter: OLD_ITER, salt: DEMO_SALTS[1] },
]
export const PROBES = ["alice", "bob", "zz-nobody"] // the attacker's names; zz-nobody surely does not exist
export const GUESS_LIST = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"]

export type Answer = { text: string; work: number; ok: boolean }
export class Server {
  fails: Record<string, number> = {}
  private rec = new Map(ACCOUNTS.map((a) => [a.name, { iter: a.iter, rec: makeRecord(a.password, a.salt, LAB_ITER) }]))
  fix: Fixes
  constructor(fix: Fixes) { this.fix = fix }

  login(name: string, password: string): Answer {
    const f = this.fix
    if (f.throttle && (this.fails[name] ?? 0) >= FREE_TRIES) return { text: "Too many attempts. Try again later.", work: 0, ok: false } // counted for every name, real or not
    const a = this.rec.get(name)
    const ok = a ? verifyRecord(a.rec, password) : false
    const work = workFor(a ? a.iter : null, { dummy: f.dummy, pad: f.pad })
    if (ok) { this.fails[name] = 0; return { text: "Welcome", work, ok } }
    this.fails[name] = (this.fails[name] ?? 0) + 1
    return { text: f.same ? "Wrong user or password" : a ? "Wrong password" : "No such user", work, ok }
  }
}

export type Attack = { id: "message" | "timing" | "guess"; found: string[]; closed: boolean; lines: string[] }
/** The three attacks on one setting of the fixes. */
export function attacks(fix: Fixes): Attack[] {
  const s = new Server(fix)
  const probes = PROBES.map((n) => ({ n, ...s.login(n, "wrong-guess") }))
  const msgRef = probes[2].text
  const byMessage = probes.slice(0, 2).filter((p) => p.text !== msgRef).map((p) => p.n)
  const byTime = probes.slice(0, 2).filter((p) => p.work !== probes[2].work).map((p) => p.n)
  const g = new Server(fix)
  let cracked = ""
  let tries = 0
  let blocked = 0
  for (const guess of GUESS_LIST) {
    const a = g.login("bob", guess)
    tries++
    if (a.ok) { cracked = guess; break }
    if (a.text.startsWith("Too many")) blocked++
  }
  return [
    { id: "message", found: byMessage, closed: byMessage.length === 0, lines: probes.map((p) => `${p.n}: "${p.text}"`) },
    { id: "timing", found: byTime, closed: byTime.length === 0, lines: probes.map((p) => `${p.n}: ${p.work.toLocaleString("en-US")} iterations`) },
    { id: "guess", found: cracked ? ["bob"] : [], closed: !cracked, lines: [cracked ? `bob's password found at guess ${tries}: ${cracked}` : `${tries} guesses, ${blocked} of them refused: nothing found`] },
  ]
}
