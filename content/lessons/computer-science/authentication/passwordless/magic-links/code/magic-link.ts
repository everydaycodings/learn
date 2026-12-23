// Magic links: make a random token, keep only its hash, and confirm it once, in time, in the browser that asked. Node built-ins only.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

const TTL = 600 // a link works for 10 minutes
const MAX_ACTIVE = 3 // live links one account may hold
const USERS = ["alice@example.com", "bob@example.com"]
const GENERIC = "If that address has an account, we sent a link."

const pretend = (n: number): Buffer => Buffer.from(Array.from({ length: 32 }, (_, j) => (n * 53 + j * 29 + 11) % 256))

const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// @step make
function makeToken(raw: Buffer): string {
  return raw.toString("hex") // @note 32 bytes from a secure random generator, written as 64 hex characters. That is 256 bits: nobody can guess it, so the token itself is the whole secret.
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex") // @note The table keeps only this fingerprint. A fast hash is right here: the token is random and 256 bits long, so there is nothing to guess and a slow hash would only cost time.
}
// @end

type Row = { user: string; hash: string; device: string; expires: number; used: boolean }
let rows: Row[] = [] // what the server keeps
const mails: string[] = []

// @step request
function requestLink(email: string, device: string, token: string, now: number): string {
  if (!USERS.includes(email)) return GENERIC // @note The same answer for an address with no account, so the form cannot be used to find out who has one. No mail is sent.
  const live = rows.filter((r) => r.user === email && !r.used && now < r.expires)
  if (live.length >= MAX_ACTIVE) rows.splice(rows.indexOf(live[0]), 1) // @note A fourth link retires the oldest live one, so one account never holds many working links.
  rows.push({ user: email, hash: hashToken(token), device, expires: now + TTL, used: false }) // @note The device is the id from a cookie set in the browser that asked. The token itself is not stored, only its hash.
  mails.push(token)
  return GENERIC
}
// @end

const preview = (token: string): string => { void token; return "confirm page" } // a GET shows a page with a button and changes nothing

// @step confirm
function confirm(token: string, device: string, now: number): string {
  const h = hashToken(token)
  const row = rows.find((r) => same(r.hash, h)) // @note Hash what arrived and look for that hash. The compare does not stop at the first difference.
  if (!row) return "unknown"
  if (row.used) return "already used"
  if (now >= row.expires) return "expired" // @note The link is dead from the very second its time is up.
  if (!same(row.device, device)) return "wrong device" // @note Another browser holds the link. It is refused and the link is not used up, so the real owner can still finish.
  row.used = true // @note Single use. A real table does this as one UPDATE ... WHERE used = false, so two clicks at once cannot both win.
  return "signed in as " + row.user
}
// @end

const line = (label: string, value: string | number) => console.log(`${label.padEnd(27)}: ${value}`)

line("real token", `${makeToken(randomBytes(32)).length} hex characters, 256 bits`)
const t1 = makeToken(pretend(1))
line("token, first 16", t1.slice(0, 16))
line("stored hash, first 16", hashToken(t1).slice(0, 16))
line("request, alice", requestLink("alice@example.com", "d-4f2a", t1, 0))
line("request, nobody", requestLink("nobody@example.com", "d-1", makeToken(pretend(8)), 0))
line("mails sent", mails.length)
line("scanner GET", `${preview(t1)}, link ${rows[0].used ? "used" : "still unused"}`)
line("alice POST", confirm(t1, "d-4f2a", 30))
line("alice POST again", confirm(t1, "d-4f2a", 31))
rows = []
const t2 = makeToken(pretend(2))
requestLink("alice@example.com", "d-4f2a", t2, 100)
line("other browser", confirm(t2, "d-9b11", 110))
line("right browser after", confirm(t2, "d-4f2a", 111))
rows = []
const t3 = makeToken(pretend(3))
requestLink("alice@example.com", "d-4f2a", t3, 200)
line("ten minutes late", confirm(t3, "d-4f2a", 800))
line("never issued", confirm(makeToken(pretend(9)), "d-4f2a", 5))
rows = []
const tokens = [4, 5, 6, 7].map((n) => makeToken(pretend(n)))
tokens.forEach((t, i) => requestLink("alice@example.com", "d-4f2a", t, i))
line("live after 4 requests", rows.length)
line("oldest of the four", confirm(tokens[0], "d-4f2a", 5))
