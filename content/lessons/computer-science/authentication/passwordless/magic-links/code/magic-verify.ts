// Email codes and the rest of the checks: a six-digit code with a tries limit, a keyed hash, a send limit and a safe "next" address. Node built-ins only.
// The "random" bytes of the demo are fixed, so every run prints the same text.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"

const TTL = 600 // a code works for 10 minutes
const TRIES = 5 // wrong guesses before the code is locked
const SEND_LIMIT = 3 // mails per address in one window
const SEND_WINDOW = 3600
const SERVER_KEY = "magic-demo-key" // lives in server config, never in the table
const ALICE = "alice@example.com"

const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// @step code
function makeCode(fourBytes: Buffer): string {
  return String(fourBytes.readUInt32BE(0) % 10 ** 6).padStart(6, "0") // @note Four random bytes make a number up to about 4.3 billion. Taking it modulo a million leaves a code of six digits. The leftover bias is under 0.0003 percent.
}

function macCode(user: string, code: string): string {
  return createHmac("sha256", SERVER_KEY).update(`${user}|${code}`).digest("hex") // @note A keyed hash (HMAC). A plain hash of a six-digit code would be cracked in under a second from a stolen table. This one needs a key that is not in the table.
}
// @end

const row = { user: "", mac: "", expires: 0, tries: 0, used: false }

function issue(user: string, fourBytes: Buffer, now: number): string {
  const code = makeCode(fourBytes)
  Object.assign(row, { user, mac: macCode(user, code), expires: now + TTL, tries: 0, used: false })
  return code
}

// @step check
function check(user: string, guess: string, now: number): string {
  if (row.user !== user) return "unknown"
  if (row.used) return "already used"
  if (now >= row.expires) return "expired"
  if (row.tries >= TRIES) return "locked" // @note After five wrong guesses even the right code is refused. Only a new code, with a new count, starts over.
  if (same(row.mac, macCode(user, guess))) {
    row.used = true // @note Single use, as with a link.
    return "signed in as " + user
  }
  row.tries++ // @note Every wrong guess is counted before the answer is given.
  return row.tries >= TRIES ? "wrong, locked" : `wrong, ${TRIES - row.tries} left`
}
// @end

let sent: number[] = []

// @step limits
function allowSend(now: number): boolean {
  sent = sent.filter((t) => now - t < SEND_WINDOW) // @note Only sends from the last hour count.
  if (sent.length >= SEND_LIMIT) return false
  sent.push(now)
  return true
}

function safeNext(next: string): string {
  if (next.length === 0 || next.length > 200) return "/"
  if (next[0] !== "/" || next[1] === "/" || next[1] === "\\") return "/" // @note Only a path on this site: one slash, then not a second slash or a backslash. Browsers read //evil.example and /\evil.example as another site.
  for (let i = 0; i < next.length; i++) {
    if (next.charCodeAt(i) < 0x20 || next.charCodeAt(i) === 0x7f) return "/" // @note Browsers delete tabs and line breaks inside an address, so /(tab)/evil.example becomes //evil.example. Control characters are refused.
  }
  return next
}
// @end

const line = (label: string, value: string | number) => console.log(`${label.padEnd(27)}: ${value}`)

line("real code", `${makeCode(randomBytes(4)).length} digits, 1000000 possible`)
const FOUR = Buffer.from([0x1a, 0x2b, 0x3c, 0x4d])
const code = issue(ALICE, FOUR, 0)
line("code", code)
line("stored (hmac, first 16)", row.mac.slice(0, 16))
for (const g of ["000000", "000001", "000002", "000003", "000004"]) line("guess " + g, check(ALICE, g, 10))
line("right code, now", check(ALICE, code, 11))
line("chance in 5 tries", `${TRIES} in ${10 ** 6}`)
issue(ALICE, FOUR, 20)
line("new code, right", check(ALICE, code, 21))
line("same code again", check(ALICE, code, 22))
issue(ALICE, FOUR, 30)
line("code, 10 minutes late", check(ALICE, code, 630))
line("sends at 0, 10, 20, 30", [0, 10, 20, 30].map((t) => (allowSend(t) ? "sent" : "refused")).join(", "))
line("send again at 3601", allowSend(3601) ? "sent" : "refused")
const cases: [string, string][] = [["a path", "/settings"], ["a path with a query", "/a?b=1"], ["another site", "https://evil.example/"], ["two slashes", "//evil.example"], ["slash then backslash", "/\\evil.example"], ["slash, tab, slash", "/\t/evil.example"], ["a line break inside", "/ok\r\nSet-Cookie: x=1"], ["empty", ""]]
for (const [label, n] of cases) line("next, " + label, safeNext(n))
const sha = (s: string) => createHash("sha256").update(s).digest("hex")
const plain = sha(`${ALICE}|${code}`)
let n = 0
while (sha(`${ALICE}|${String(n).padStart(6, "0")}`) !== plain) n++
line("stolen table, plain hash", `code ${String(n).padStart(6, "0")} found after ${n + 1} guesses`)
let keyed = 0
for (let i = 0; i < 1e6; i++) if (sha(`${ALICE}|${String(i).padStart(6, "0")}`) === row.mac) keyed++
line("stolen table, keyed hash", `${keyed} matches in 1000000 guesses, no key`)
