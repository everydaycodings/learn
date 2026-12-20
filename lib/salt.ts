// Salted password hashes, the attacks they stop, and a tiny rainbow table, written to be read.
// Everything here uses SHA-256 on purpose: it is the simplest hash to show. It is NOT a password hash (see the lesson).
import { fromHex, fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export type { Bytes }
export { fromHex, fromText, toHex }

/** SHA-256 of text, as 64 hex characters. */
export const hashHex = (s: string) => toHex(sha256(fromText(s)))

// --- the running example ---------------------------------------------------------------------------
// Four invented users. alice and bob chose the same password. Salts are fixed here so every number is repeatable;
// a real site draws a fresh random salt for each user.
export type User = { name: string; password: string; salt: string }
export const USERS: User[] = [
  { name: "alice", password: "hunter2", salt: "5b1e0c7a9d3f42e8a6c1b07d94e2f358" },
  { name: "bob", password: "hunter2", salt: "c04a7e19b2d85f63e1a9047bd3c6285f" },
  { name: "carol", password: "2580", salt: "7d93f1a5c80e264b9a1d5e7f30c2b846" },
  { name: "dave", password: "dragon", salt: "e8216bd0a47c93f5128e6a0db95c7f31" },
]

/** What the attacker tries: 24 very common passwords, then every four-digit PIN. */
export const DICTIONARY = [
  "123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
  "master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars",
]
export const PIN_COUNT = 10000
export const pin = (n: number) => String(n).padStart(4, "0")
export const GUESSES: string[] = [...DICTIONARY, ...Array.from({ length: PIN_COUNT }, (_, n) => pin(n))]

// --- hashing with a salt -----------------------------------------------------------------------------
/** sha256(salt, then password), as hex. An empty salt is the unsalted hash. */
export const saltedHash = (salt: Bytes, password: string) => toHex(sha256([...salt, ...fromText(password)]))

/** "$s256$<salt hex>$<hash hex>": the record a database would hold. The salt travels with the hash. */
export const record = (salt: Bytes, password: string) => `$s256$${toHex(salt)}$${saltedHash(salt, password)}`

/** Recompute with the salt stored in the record. */
export function verify(rec: string, password: string): boolean {
  const [, tag, salt, hash] = rec.split("$")
  return tag === "s256" && saltedHash(fromHex(salt), password) === hash
}

// --- the attacker's cost -------------------------------------------------------------------------------
/** Hashes needed to try `guesses` guesses on `users` users. Unsalted: one hash per guess serves all. Salted: one per guess per user. */
export const attackCost = (guesses: number, users: number, salted: boolean) => (salted ? guesses * users : guesses)

/** Position (1-based) in GUESSES where a password first appears, or 0. */
export const guessNumber = (pw: string) => GUESSES.indexOf(pw) + 1

/** Really run the whole guess list and count hashes. */
export function runAttack(users: User[], salted: boolean) {
  const cracked: Record<string, string> = {}
  let hashes = 0
  if (!salted) {
    const want = users.map((u) => saltedHash([], u.password))
    for (const g of GUESSES) {
      hashes++
      const h = saltedHash([], g)
      users.forEach((u, i) => { if (want[i] === h) cracked[u.name] = g })
    }
  } else {
    for (const u of users) {
      const want = saltedHash(fromHex(u.salt), u.password)
      for (const g of GUESSES) {
        hashes++
        if (saltedHash(fromHex(u.salt), g) === want) cracked[u.name] = g
      }
    }
  }
  return { hashes, cracked }
}

// --- a rainbow table on a tiny space (four-digit PINs) -----------------------------------------------
/** Reduction: turn a hash back into some PIN. Column c adds c, so each column has its own function. */
export function reduce(hash: string, col: number): string {
  return pin((parseInt(hash.slice(0, 8), 16) + col) % PIN_COUNT)
}
/** One chain of `len` PINs: PIN, hash, reduce, hash, reduce ... */
export function chain(start: string, len: number): string[] {
  const out = [start]
  for (let c = 0; c < len - 1; c++) out.push(reduce(hashHex(out[c]), c))
  return out
}
export type Table = { len: number; ends: Map<string, string[]> } // end PIN -> start PINs
export function buildTable(starts: string[], len: number): Table {
  const ends = new Map<string, string[]>()
  for (const s of starts) {
    const e = chain(s, len)[len - 1]
    ends.set(e, [...(ends.get(e) ?? []), s])
  }
  return { len, ends }
}
/** The table the lesson uses: 200 chains of 100 PINs, starting at 0000, 0050, 0100 ... */
export const RAINBOW_LEN = 100
export const RAINBOW_STARTS = Array.from({ length: 200 }, (_, i) => pin(i * 50))
export const rainbowTable = () => buildTable(RAINBOW_STARTS, RAINBOW_LEN)

/** Find the PIN behind `target` (a hash). Walk the target forward from each column, last column first. When the walk lands on a stored
 *  end, rebuild that chain from its start and look for the hash. `falseAlarms` counts ends that matched but did not contain it. */
export function lookup(t: Table, target: string): { pin: string | null; hashes: number; col: number; start: string; falseAlarms: number } {
  let hashes = 0, falseAlarms = 0
  for (let c = t.len - 2; c >= 0; c--) {
    let p = reduce(target, c)
    for (let j = c + 1; j <= t.len - 2; j++) { p = reduce(hashHex(p), j); hashes++ }
    for (const s of t.ends.get(p) ?? []) {
      let q = s, found: string | null = null
      for (let j = 0; j < t.len && found === null; j++) {
        hashes++
        if (hashHex(q) === target) found = q
        else q = reduce(hashHex(q), j)
      }
      if (found !== null) return { pin: found, hashes, col: c, start: s, falseAlarms }
      falseAlarms++
    }
  }
  return { pin: null, hashes, col: -1, start: "", falseAlarms }
}

// --- salting choices, good and bad ---------------------------------------------------------------------
export type Scheme = "none" | "global" | "username" | "short" | "random" | "reused"
export const SCHEMES: { id: Scheme; label: string }[] = [
  { id: "none", label: "No salt" },
  { id: "global", label: "One salt for the whole site" },
  { id: "username", label: "The username as the salt" },
  { id: "short", label: "A random 1-byte salt" },
  { id: "random", label: "A random 16-byte salt per user" },
  { id: "reused", label: "A 16-byte salt, kept when the password changes" },
]
const GLOBAL_SALT = "7e3a91c5d04b8f26"
/** The salt each scheme gives a user. `short` takes one byte of the user's fixed salt. */
export function saltFor(scheme: Scheme, u: User): Bytes {
  switch (scheme) {
    case "none": return []
    case "global": return fromHex(GLOBAL_SALT)
    case "username": return fromText(u.name)
    case "short": return fromHex(u.salt.slice(0, 2))
    default: return fromHex(u.salt)
  }
}
export type LabResult = {
  rows: { label: string; salt: string; hash: string }[]
  equalShown: boolean // two stored hashes are equal, so the table shows who shares a password
  hashes: number // hashes the attacker needs to try every guess against `users` users
  reusable: boolean // a table built for this scheme also works on another site
}
/** What a thief sees and what it costs to crack a table of `users` users. Hash counts follow attackCost over the number of different salts. */
export function lab(scheme: Scheme, users: number): LabResult {
  const rows = USERS.map((u) => ({ label: u.name, salt: toHex(saltFor(scheme, u)), hash: saltedHash(saltFor(scheme, u), u.password) }))
  if (scheme === "reused") rows.splice(2, 0, { label: "bob, backup from before a change", salt: rows[1].salt, hash: rows[1].hash })
  const hashes = [...new Set(rows.map((r) => r.hash))]
  const different = scheme === "none" || scheme === "global" ? 1 : scheme === "short" ? Math.min(users, 256) : users
  return {
    rows,
    equalShown: hashes.length < rows.length,
    hashes: attackCost(GUESSES.length, different, true),
    reusable: scheme === "none" || scheme === "global" || scheme === "username" || scheme === "short",
  }
}
