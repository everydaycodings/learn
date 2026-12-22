// Password reset: a random single-use token, stored only as a hash, with a short life, and the same reply whether or not the email exists.
// Node built-ins only. The token is 32 random bytes, so a fast hash is enough to store it: there is nothing to guess offline.
import { createHash, randomBytes } from "node:crypto"

const TTL = 900 // @note Fifteen minutes, our choice. OWASP says "an appropriate period" and gives no number.
const SAME_REPLY = "if that address has an account, we sent a link"

const sha256Hex = (text: string) => createHash("sha256").update(text).digest("hex")

type User = { password: string; sessions: Set<string> }
type Reset = { email: string; expires: number; used: boolean }
const users: Record<string, User> = { "alice@example.com": { password: "old-record", sessions: new Set(["s1"]) } } // @note The sign-in lesson's record, and one open session.
const resets = new Map<string, Reset>() // token hash -> reset
const outbox: [string, string][] = []

// @step request
function requestReset(email: string, now: number): string {
  if (email in users) {
    const token = randomBytes(32).toString("hex") // @note 32 bytes from the operating system's secure random source: 256 bits, impossible to guess.
    resets.set(sha256Hex(token), { email, expires: now + TTL, used: false }) // @note The database keeps only the hash. A leaked table gives nobody a working link.
    outbox.push([email, token]) // @note The token leaves the server once, inside the email. In production this goes to a queue, so an unknown address takes the same time.
  }
  return SAME_REPLY // @note The same words for a real and an invented address.
}
// @end

// @step redeem
function redeemReset(token: string, newPassword: string, now: number): string {
  const r = resets.get(sha256Hex(token)) // @note Look the token up by its hash. The lookup key is a hash, so how long it takes teaches an attacker nothing.
  if (r === undefined) return "wrong token" // @note An unknown token and a guessed one look the same.
  if (r.used) return "used" // @note One use. A second try with the same link fails.
  if (now > r.expires) return "expired"
  if ([...newPassword].length < 15) return "too short, token kept" // @note The usual sign-up rules apply. A refusal does not spend the token.
  r.used = true
  const u = users[r.email]
  u.password = "new-record" // @note The new password is hashed as at sign-up. Here it is a stand-in.
  const cleared = u.sessions.size
  u.sessions.clear() // @note Anyone who was signed in, including a thief, is signed out.
  return `ok, sessions cleared: ${cleared}`
}
// @end

console.log("request alice@example.com:", requestReset("alice@example.com", 0))
console.log("request nobody@example.com:", requestReset("nobody@example.com", 0))
const token = outbox[0][1]
console.log("emails sent:", outbox.length)
console.log(`token: ${token.length} hex characters, database stores a hash: ${[...resets.keys()][0].length} hex characters, equal: ${resets.has(token) ? "True" : "False"}`)
console.log("wrong token:", redeemReset("0".repeat(64), "violet-teapot-marsh-47", 60))
console.log("weak new password:", redeemReset(token, "short", 120))
console.log("good password after 5 minutes:", redeemReset(token, "violet-teapot-marsh-47", 300))
console.log("the same link again:", redeemReset(token, "violet-teapot-marsh-47", 301))
requestReset("alice@example.com", 1000)
console.log("a new link after 16 minutes:", redeemReset(outbox[1][1], "violet-teapot-marsh-47", 1000 + 960))
