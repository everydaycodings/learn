// A remember-me cookie that is split into a selector and a validator: issue it, redeem it with rotation, refuse bad ones, and catch a copy.
// Node built-ins only. The "random" values are fixed so the output is the same every run; a real server uses crypto.randomBytes.
import { createHash, timingSafeEqual } from "node:crypto"

const DAY = 86400
const LIFE = 30 * DAY
const GRACE = 10
const POOL = [
  "b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
  "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
  "95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
  "d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
  "e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
  "64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
  "193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
]
type Row = { user: string; hash: string; prev: string; rotated: number; expires: number }
const rows = new Map<string, Row>() // selector -> the row the database keeps
type Result = [why: string, user: string | null, cookie: string | null]

const rand = (n: number) => POOL.shift()!.slice(0, 2 * n) // n pretend-random bytes as 2n hex characters
const sha = (text: string) => createHash("sha256").update(text).digest("hex")
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"))

// @step issue
function issue(user: string, now: number): string {
  const selector = rand(6), validator = rand(32) // @note The selector (12 hex characters) finds the row. The validator (64 hex characters, 256 bits) is the secret.
  rows.set(selector, { user, hash: sha(validator), prev: "", rotated: now, expires: now + LIFE }) // @note Only the hash of the validator is stored. A copy of this table is not a copy of any cookie.
  return `${selector}:${validator}`
}
// @end

// @step redeem
function redeem(value: string, now: number): Result {
  if (!/^[0-9a-f]{12}:[0-9a-f]{64}$/.test(value)) return ["malformed", null, null] // @note Wrong shape: refuse before touching the table.
  const [selector, offered] = value.split(":")
  const row = rows.get(selector)
  if (!row) return ["unknown", null, null] // @note Never issued, or already revoked.
  const h = sha(offered)
  if (same(h, row.hash)) { // @note Constant-time compare of two hashes: the time taken says nothing about where they differ.
    if (now >= row.expires) { rows.delete(selector); return ["expired", null, null] } // @note The expiry is fixed when the cookie is issued. Rotating does not extend it.
    const validator = rand(32)
    row.prev = row.hash; row.hash = sha(validator); row.rotated = now // @note Rotation: a new validator at every use. The old hash is kept for a few seconds only.
    return ["ok", row.user, `${selector}:${validator}`]
  }
  if (row.prev !== "" && same(h, row.prev) && now - row.rotated <= GRACE && now < row.expires) return ["race", row.user, null] // @note The validator replaced a moment ago: two tabs sent the same cookie. Let this one in, give no new cookie.
  rows.delete(selector) // @note A known selector with an old or invented validator. Assume the cookie was copied and end this device's token.
  return ["theft", null, null]
}
// @end

function show([why, user, cookie]: Result): string {
  if (why === "ok") return `ok, ${user}, new cookie ${cookie}`
  if (why === "race") return `race, ${user}, no new cookie`
  return why
}

const c0 = issue("alice", 0)
console.log("issue                    : cookie " + c0)
console.log("stored                   : hash " + rows.get(c0.slice(0, 12))!.hash)
const r1 = redeem(c0, DAY)
console.log("day 1                    : " + show(r1))
console.log("day 1 + 3 s, old cookie  : " + show(redeem(c0, DAY + 3)))
console.log("day 2, old cookie        : " + show(redeem(c0, 2 * DAY)) + `, rows left ${rows.size}`)
console.log("day 2, newest cookie     : " + show(redeem(r1[2]!, 2 * DAY)))
console.log("empty cookie             : " + show(redeem("", 0)))
console.log("not a cookie             : " + show(redeem("hello", 0)))
console.log("unknown selector         : " + show(redeem("ffffffffffff:" + "0".repeat(64), 0)))
const c1 = issue("alice", 0)
console.log("exactly 30 days later    : " + show(redeem(c1, LIFE)))
const c2 = issue("alice", 0)
console.log("wrong validator          : " + show(redeem(c2.slice(0, 13) + "0".repeat(64), 60)) + `, rows left ${rows.size}`)
