// The devices page and the break-it lab: list remembered devices, revoke one or all, change the password, see what a leaked table gives, and compare rotation on and off.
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
  "77b494255f694ee6d7f073180bab9ac1e5b3f006109e6a8a1fc26b81a7e3fff1",
  "2010d060bdfed948dc572c1ace52581fad3e51986148e843be01054140d619b2",
  "8f19286009685b8bf72997480909f7145ab3c62de1354f8e6b312db3a9971693",
  "f288cffd0603821f0ecf4c4a20ec976d58fff4d4c5c76f7d9ff98ac5ea920906",
  "47ffdde7fe4c7c7777b042cdbad5406987f258a197f8920963fb98cd057f7a68",
  "7e7a3c52bb7249cc0fada06748dfa5bdba704ab7973fb211bd1c469b0346bbf3",
  "277ee9e56cb227988278277f432cb56925d45af709ec248de26cdcac5c37eb7f",
  "829da741aa7a2f50df89a0180d1169aac1f03cbfcc02b382ef0a2aee5b4c0376",
  "ee08eb502006828b34e2b2d4b0cb6c11bc054ff0cef708511e7023ee0d4da74d",
]
type Row = { user: string; device: string; hash: string; prev: string; rotated: number; used: number; expires: number }
const rows = new Map<string, Row>() // selector -> the row the database keeps
type Result = [why: string, user: string | null, cookie: string | null]
let rotate = true

const rand = (n: number) => POOL.shift()!.slice(0, 2 * n) // n pretend-random bytes as 2n hex characters
const sha = (text: string) => createHash("sha256").update(text).digest("hex")
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"))

function issue(user: string, device: string, now: number): string {
  const selector = rand(6), validator = rand(32)
  rows.set(selector, { user, device, hash: sha(validator), prev: "", rotated: now, used: now, expires: now + LIFE })
  return `${selector}:${validator}`
}

function redeem(value: string, now: number): Result {
  if (!/^[0-9a-f]{12}:[0-9a-f]{64}$/.test(value)) return ["malformed", null, null]
  const [selector, offered] = value.split(":")
  const row = rows.get(selector)
  if (!row) return ["unknown", null, null]
  const h = sha(offered)
  if (same(h, row.hash)) {
    if (now >= row.expires) { rows.delete(selector); return ["expired", null, null] }
    row.used = now
    if (!rotate) return ["ok", row.user, null]
    const validator = rand(32)
    row.prev = row.hash; row.hash = sha(validator); row.rotated = now
    return ["ok", row.user, `${selector}:${validator}`]
  }
  if (row.prev !== "" && same(h, row.prev) && now - row.rotated <= GRACE && now < row.expires) return ["race", row.user, null]
  rows.delete(selector)
  return ["theft", null, null]
}

// @step devices
function devices(user: string): [string, string, number, number][] {
  const mine = [...rows].filter(([, r]) => r.user === user)
  mine.sort(([a, x], [b, y]) => y.used - x.used || (a < b ? -1 : 1)) // @note Most recently used first.
  return mine.map(([s, r]) => [s, r.device, Math.floor(r.used / DAY), Math.floor(r.expires / DAY)]) // @note Name, selector and times. The hash and the validator are never listed.
}
// @end

// @step revoke
function revoke(user: string, selector: string): boolean {
  const row = rows.get(selector)
  if (!row || row.user !== user) return false // @note A user may only revoke a row that is theirs. Without this check, anyone could end anyone's login by guessing a selector.
  return rows.delete(selector)
}
// @end

// @step revoke-all
function revokeAll(user: string, keep = ""): number {
  const gone = [...rows].filter(([s, r]) => r.user === user && s !== keep).map(([s]) => s) // @note Used for "log out everywhere" (keep the device that asked) and for a password change (keep nothing).
  for (const s of gone) rows.delete(s)
  return gone.length
}
// @end

const say = (label: string, text: string) => console.log(label.padEnd(32) + ": " + text)
const why = (value: string, now: number) => redeem(value, now)[0]

let laptop = issue("alice", "laptop", 0)
let phone = issue("alice", "phone", 0)
issue("alice", "tablet", 0)
phone = redeem(phone, 2 * DAY)[2]!
laptop = redeem(laptop, 5 * DAY)[2]!
console.log("devices on day 6 (most recent first)")
for (const [s, name, used, exp] of devices("alice")) console.log(`  ${name.padEnd(7)} ${s}  last used day ${used}, expires day ${exp}`)
say("mallory revokes the phone", revoke("mallory", phone.slice(0, 12)) ? "removed" : "refused")
say("alice revokes the phone", (revoke("alice", phone.slice(0, 12)) ? "removed" : "refused") + `, ${rows.size} left`)
say("phone cookie on day 7", why(phone, 7 * DAY))
say("log out everywhere, keep laptop", `${revokeAll("alice", laptop.slice(0, 12))} removed, ${rows.size} left`)
say("password changed", `${revokeAll("alice")} removed, ${rows.size} left`)

// A copy of the whole table. Is anything in it a cookie?
const cookie = issue("alice", "laptop", 8 * DAY)
const [selector, validator] = cookie.split(":")
const plain = new Map([[selector, validator]]) // the design that stores the validator as it is
say("leak, plain validators stored", "the table holds alice's cookie: " + (`${selector}:${plain.get(selector)}` === cookie ? "yes" : "no"))
say("leak, hashes stored", "table value as a cookie: " + why(`${selector}:${rows.get(selector)!.hash}`, 9 * DAY) + `, rows left ${rows.size}`)

// The same stolen copy, with rotation off and on.
for (rotate of [false, true]) {
  const label = rotate ? "rotation on" : "rotation off"
  let mine = issue("alice", "laptop", 0)
  const copy = mine
  const r = redeem(mine, 3 * DAY)
  mine = r[2] ?? mine
  say(label + ", alice day 3", r[0])
  say(label + ", thief day 10", why(copy, 10 * DAY))
  if (rotate) say(label + ", alice day 11", why(mine, 11 * DAY) + " (the row is gone, she types her password)")
  else {
    say(label + ", thief day 29", why(copy, 29 * DAY))
    say(label + ", alice day 30", why(mine, 30 * DAY))
  }
}
