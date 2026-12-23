// API keys done properly: make a key (prefix, id, secret, checksum), read it back, store only a hash of its secret, verify it, rotate it, and scan text for leaked ones.
// SHA-256 comes from lib/sha256.ts, so the page needs no Node modules. Time is a number of seconds passed in; random bytes are passed in too, so every output can be reproduced.
import { fromText, sha256, toHex } from "./sha256.ts"

export const SERVICE = "exa" // the made-up service name for example.com
export const ID_BYTES = 4 // the public part: 4 bytes, 8 hex characters
export const SECRET_BYTES = 20 // the secret part: 20 bytes, 160 bits, 40 hex characters
export const SHAPE = /^exa_(live|test)_[0-9a-f]{8}_[0-9a-f]{40}_[0-9a-f]{8}$/
export const FIND = /exa_(?:live|test)_[0-9a-f]{8}_[0-9a-f]{40}_[0-9a-f]{8}/g

export const hex = (bytes: number[]): string => bytes.map((b) => b.toString(16).padStart(2, "0")).join("")

// --- the checksum: CRC-32 (the "zip" one, polynomial 0xEDB88320, as in RFC 1952). It catches typos. It is not a secret and not a defence. ---
const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
export function crc32(text: string): number {
  let c = 0xffffffff
  for (const b of fromText(text)) c = TABLE[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
export const crcHex = (text: string): string => crc32(text).toString(16).padStart(8, "0")

// --- making a key ---------------------------------------------------------------------------------------
/** The n-th pretend-random pair of byte lists. A real server takes them from a secure random generator instead. */
export function pretend(n: number): { id: number[]; secret: number[] } {
  const pick = (len: number, salt: number) => Array.from({ length: len }, (_, j) => (n * 53 + j * 29 + salt * 17 + 11) % 256)
  return { id: pick(ID_BYTES, 3), secret: pick(SECRET_BYTES, 7) }
}

export type Env = "live" | "test"

/** prefix + environment + id + secret + checksum, joined by underscores. */
export function makeKey(env: Env, idBytes: number[], secretBytes: number[]): string {
  const body = `${SERVICE}_${env}_${hex(idBytes)}_${hex(secretBytes)}`
  return `${body}_${crcHex(body)}`
}

export type Parsed = { ok: true; env: Env; id: string; secret: string; check: string } | { ok: false; why: "empty" | "shape" | "checksum" }

/** Read a key back. Cheap checks only: no database is needed to say no to a typo. */
export function parseKey(key: unknown): Parsed {
  if (key === "" || key === null || key === undefined) return { ok: false, why: "empty" }
  if (typeof key !== "string" || !SHAPE.test(key)) return { ok: false, why: "shape" }
  const [, env, id, secret, check] = key.split("_")
  if (crcHex(key.slice(0, key.lastIndexOf("_"))) !== check) return { ok: false, why: "checksum" }
  return { ok: true, env: env as Env, id, secret, check }
}

// --- storing and checking ------------------------------------------------------------------------------
/** What the server keeps for the secret part: SHA-256 of its text, as 64 hex characters. */
export const hashSecret = (secret: string): string => toHex(sha256(fromText(secret)))

/** Compare two texts without stopping at the first difference. */
export function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export type Row = { id: string; label: string; env: Env; hash: string; scopes: string[]; created: number; expires: number | null; revoked: boolean; lastUsed: number | null }
export type Why = "ok" | "empty" | "shape" | "checksum" | "unknown" | "wrong" | "revoked" | "expired" | "scope"
export type Verdict = { ok: boolean; why: Why; label?: string; scopes?: string[] }

export class KeyStore {
  rows = new Map<string, Row>()
  lookups = 0 // how many times the table was asked, so a figure can show that typos never reach it

  /** Make a key, keep a hash of its secret, and give the key back once. */
  issue(label: string, env: Env, idBytes: number[], secretBytes: number[], scopes: string[], now: number, expires: number | null = null): string {
    const key = makeKey(env, idBytes, secretBytes)
    const p = parseKey(key)
    if (!p.ok) throw new Error("bad key")
    this.rows.set(p.id, { id: p.id, label, env, hash: hashSecret(p.secret), scopes, created: now, expires, revoked: false, lastUsed: null })
    return key
  }

  /** `need` is the scope the request wants, such as "invoices:read". Order of checks: shape, checksum, id, secret, revoked, expired, scope. */
  verify(key: unknown, now: number, need?: string): Verdict {
    const p = parseKey(key)
    if (!p.ok) return { ok: false, why: p.why }
    this.lookups++
    const row = this.rows.get(p.id)
    if (!row) return { ok: false, why: "unknown" }
    if (!sameText(row.hash, hashSecret(p.secret))) return { ok: false, why: "wrong" }
    if (row.revoked) return { ok: false, why: "revoked" }
    if (row.expires !== null && now >= row.expires) return { ok: false, why: "expired" }
    if (need !== undefined && !row.scopes.includes(need)) return { ok: false, why: "scope", label: row.label, scopes: row.scopes }
    row.lastUsed = now
    return { ok: true, why: "ok", label: row.label, scopes: row.scopes }
  }

  revoke(id: string): boolean {
    const row = this.rows.get(id)
    if (!row) return false
    row.revoked = true
    return true
  }

  /** Ask the old key to stop working at time t (a grace period for a rotation). */
  expireAt(id: string, t: number): boolean {
    const row = this.rows.get(id)
    if (!row) return false
    row.expires = t
    return true
  }
}

// --- rotation: which of one program's keys are accepted at this moment ---------------------------------------
export type KeyLife = { id: string; from: number; until: number | null; revoked: boolean }
/** Ids of the keys that work at `now`: started, not past `until`, not revoked. */
export function accepted(keys: KeyLife[], now: number): string[] {
  return keys.filter((k) => now >= k.from && (k.until === null || now < k.until) && !k.revoked).map((k) => k.id)
}

// --- scanning text for leaked keys -----------------------------------------------------------------------
export type Hit = { line: number; match: string; valid: boolean }
/** Every text that looks like one of our keys, and whether its checksum fits. Real scanners drop the ones that do not. */
export function scan(text: string): Hit[] {
  const hits: Hit[] = []
  text.split("\n").forEach((ln, i) => {
    for (const m of ln.match(FIND) ?? []) hits.push({ line: i + 1, match: m, valid: parseKey(m).ok })
  })
  return hits
}
/** A scanner for keys with no prefix: it can only look for "40 hex characters", which is also how a git commit id looks. */
export function scanBare(text: string): { line: number; match: string }[] {
  const out: { line: number; match: string }[] = []
  text.split("\n").forEach((ln, i) => {
    for (const m of ln.match(/\b[0-9a-f]{40}\b/g) ?? []) out.push({ line: i + 1, match: m })
  })
  return out
}

// --- how long a guess takes -----------------------------------------------------------------------------
/** Years to try every one of 2^bits possibilities at `perSecond` guesses a second. */
export const yearsToTry = (bits: number, perSecond: number): number => 2 ** bits / perSecond / 31557600
/** The attacker has the row and builds a key from its hash, with a checksum that fits (the checksum is public). */
export function forgeFromRow(row: Row): string {
  const body = `${SERVICE}_${row.env}_${row.id}_${row.hash.slice(0, 40)}`
  return `${body}_${crcHex(body)}`
}

export const ALICE = "billing-report" // the program that holds the key
export const SCOPE = "invoices:read"
