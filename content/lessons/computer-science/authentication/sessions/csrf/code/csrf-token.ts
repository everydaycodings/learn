// Per-session CSRF tokens: a stored token checked in constant time, and a signed double-submit token bound to the session with HMAC-SHA-256.
// Node built-ins only. The key and the counter are demo values: a real key is 32 random bytes kept out of the code.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

const KEY = "example.com csrf demo key, not a secret"
const ALICE = "2a35404b56616c77828d98a3aeb9c4cf"
const BOB = "4f5a65707b86919ca7b2bdc8d3dee9f4"

// a counter that looks random, so that every run prints the same text
const demoToken = (n: number) => Array.from({ length: 16 }, (_, j) => ((n * 53 + j * 7 + 3) % 256).toString(16).padStart(2, "0")).join("")

function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

const tokens = new Map<string, string>()
let counter = 0

// @step issue
function issue(sid: string): string {
  if (!tokens.has(sid)) tokens.set(sid, demoToken(++counter)) // @note A real server uses randomBytes(16).toString("hex"): 16 random bytes, 128 bits. One token per session, so every form and script on the page can use it.
  return tokens.get(sid)!
}
// @end

// @step check
function check(sid: string, submitted: string | null): string {
  const want = tokens.get(sid)
  if (want === undefined) return "refused (no token for this session)"
  if (!submitted) return "refused (token missing)" // @note Missing and empty are refused before comparing. Two empty strings are equal, and that must never count as a pass.
  if (same(want, submitted)) return "accepted" // @note Constant time: the comparison does not stop at the first wrong character, so the response time says nothing about how much of a guess was right.
  return "refused (wrong token)"
}
// @end

const field = (s: string) => `${s.length}:${s}`

// @step sign
const tagOf = (sid: string, rand: string) => createHmac("sha256", KEY).update(field(sid) + field(rand)).digest("hex") // @note HMAC-SHA-256 over the session id and the random value. Each field has its length in front, so moving a character from one to the other changes the bytes.

const signToken = (sid: string, rand: string) => rand + "." + tagOf(sid, rand) // @note The token is the random value, a dot and the tag. It goes in a cookie and in the form, and nothing is stored on the server.
// @end

// @step verify-signed
function checkSigned(sid: string, cookie: string, submitted: string): string {
  if (!sid) return "refused (no session)"
  if (!cookie || !submitted) return "refused (token missing)"
  if (!same(cookie, submitted)) return "refused (cookie and field differ)" // @note The cookie and the field must agree, as in the plain double-submit. This alone is not enough.
  const m = /^([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(submitted)
  if (!m) return "refused (malformed token)"
  if (!same(tagOf(sid, m[1]), m[2])) return "refused (tag does not fit this session)" // @note The server computes the tag for this session itself. A planted value, or a token made for another session, has no tag that fits.
  return "accepted"
}
// @end

function checkNaive(cookie: string, submitted: string): string {
  return cookie && same(cookie, submitted) ? "accepted (the cookie and the field agree, so anyone who can set a cookie passes)" : "refused"
}

const row = (label: string, value: string) => console.log(label.padEnd(22) + ": " + value)
const alice = issue(ALICE)
row("issue alice", alice)
row("issue alice again", issue(ALICE) === alice ? "same token" : "different token")
row("issue bob", issue(BOB))
row("real generator", randomBytes(16).toString("hex").length + " hex characters")
row("right token", check(ALICE, alice))
row("no token", check(ALICE, null))
row("empty string", check(ALICE, ""))
row("wrong token", check(ALICE, demoToken(9)))
row("bob's token", check(ALICE, tokens.get(BOB)!))
row("one character changed", check(ALICE, "g" + alice.slice(1)))
row("no session", check("f".repeat(32), alice))
const signed = signToken(ALICE, demoToken(7))
row("signed token", signed)
row("signed, right", checkSigned(ALICE, signed, signed))
row("signed, bob's session", checkSigned(BOB, signed, signed))
row("signed, planted cookie", checkSigned(ALICE, "planted", "planted"))
row("signed, field changed", checkSigned(ALICE, signed, signed.slice(0, -1) + "0"))
row("signed, nothing sent", checkSigned(ALICE, signed, ""))
row("naive, planted cookie", checkNaive("planted", "planted"))
