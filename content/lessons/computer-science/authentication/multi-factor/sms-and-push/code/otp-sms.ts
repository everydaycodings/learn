// Codes by text message, done carefully: an unbiased six-digit code, only a keyed hash stored, expiry, tries, single use and resend limits.
// Time and random bytes are passed in, so every run prints the same lines. Node built-ins only.
import { createHmac, timingSafeEqual } from "node:crypto"

const KEY = Buffer.from("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47", "hex") // the server's secret, never sent to a phone
const MOD = 1000000
const TTL = 300 // seconds a code lives
const TRIES = 3 // wrong answers allowed per code
const GAP = 30 // seconds between two sends
const PER_HOUR = 3 // sends allowed in any hour
const LIMIT32 = Math.floor(2 ** 32 / MOD) * MOD // 4294000000

// @step bias
const chances = (values: number, code: number) => Math.floor(values / MOD) + (code < values % MOD ? 1 : 0) // @note How many of `values` equally likely inputs end on `code` after % 1000000.

function unbiasedCode(bytes: number[]): string | null {
  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    const v = ((bytes[i] << 24) >>> 0) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3]
    if (v < LIMIT32) return String(v % MOD).padStart(6, "0") // @note Below the limit, every code has exactly the same number of inputs.
  }
  return null // @note Every block was thrown away. The caller must supply more random bytes.
}
// @end

// @step issue
type Rec = { hash: string; expires: number; triesLeft: number; used: boolean }
type Acct = { user: string; sends: number[]; rec: Rec | null }

const hashCode = (user: string, code: string) => createHmac("sha256", KEY).update(`${user}:${code}`).digest("hex") // @note Keyed, because a bare hash of six digits can be undone in a million tries.

function issue(a: Acct, now: number, bytes: number[]): { result: string; code?: string } {
  if (a.sends.length && now - a.sends[a.sends.length - 1] < GAP) return { result: "too-soon" } // @note Resend limits protect the user's phone and your SMS bill.
  if (a.sends.filter((t) => now - t < 3600).length >= PER_HOUR) return { result: "limit" }
  const code = unbiasedCode(bytes)
  if (code === null) return { result: "need-more-bytes" }
  a.sends.push(now)
  a.rec = { hash: hashCode(a.user, code), expires: now + TTL, triesLeft: TRIES, used: false } // @note Only the hash, the expiry and the counters are stored. The code itself goes to the SMS provider and is forgotten.
  return { result: "sent", code }
}
// @end

// @step check
function check(a: Acct, typed: string, now: number): string {
  const r = a.rec
  if (typed.trim() === "") return "empty" // @note An empty answer is refused without spending a try.
  if (r === null) return "no-code"
  if (r.used) return "used" // @note Single use: a code that worked once never works again.
  if (now >= r.expires) return "expired" // @note The code is dead at its expiry second, not one second later.
  if (r.triesLeft <= 0) return "too-many-tries" // @note Checked before the comparison, so a locked code cannot confirm a guess.
  const want = Buffer.from(r.hash)
  const got = Buffer.from(hashCode(a.user, typed.trim()))
  if (want.length === got.length && timingSafeEqual(want, got)) {
    r.used = true
    return "accepted"
  }
  r.triesLeft-- // @note A wrong answer costs one try.
  return "wrong"
}
// @end

// @step demo
const show = (label: string, value: string) => console.log(`${label.padEnd(24)} : ${value}`)
const FF = [255, 255, 255, 255]
const B1 = [...FF, 42, 92, 145, 7] // the first block is thrown away, the second makes the code
const B2 = [17, 200, 3, 99]
const B3 = [5, 5, 5, 5]

show("24-bit naive, code 000000", `${chances(2 ** 24, 0)} chances`)
show("24-bit naive, code 999999", `${chances(2 ** 24, 999999)} chances`)
show("32-bit naive, code 000000", `${chances(2 ** 32, 0)} chances`)
show("32-bit naive, code 999999", `${chances(2 ** 32, 999999)} chances`)
show("block ffffffff", unbiasedCode(FF) ?? "none, ask for more bytes")
show("blocks ffffffff 2a5c9107", `${unbiasedCode(B1)}`)

const a: Acct = { user: "alice", sends: [], rec: null }
const first = issue(a, 1000, B1)
show("send at 1000", `${first.result}, code ${first.code}`)
show("stored hash", `${a.rec!.hash.slice(0, 16)}...`)
show("stored expiry and tries", `${a.rec!.expires} and ${a.rec!.triesLeft}`)
show("resend at 1010", issue(a, 1010, B2).result)
const second = issue(a, 1040, B2)
show("resend at 1040", `${second.result}, code ${second.code}`)
const third = issue(a, 1100, B3)
show("resend at 1100", `${third.result}, code ${third.code}`)
show("resend at 1200", issue(a, 1200, B3).result)
show("first code at 1110", check(a, first.code!, 1110)) // @note Each send replaces the stored record, so earlier codes stop working.
show("empty answer", check(a, "  ", 1110))
show("tries left", String(a.rec!.triesLeft))
show("newest code", check(a, third.code!, 1111))
show("same code again", check(a, third.code!, 1112))

const b: Acct = { user: "alice", sends: [], rec: null }
const sentB = issue(b, 2000, B2)
show("three wrong answers", [1, 2, 3].map((n) => check(b, `00000${n}`, 2010)).join(", "))
show("right code after them", check(b, sentB.code!, 2020))

const c: Acct = { user: "alice", sends: [], rec: null }
const sentC = issue(c, 3000, B2)
show("one second before expiry", check(c, sentC.code!, 3299))
const d: Acct = { user: "alice", sends: [], rec: null }
issue(d, 3000, B2)
show("at the expiry second", check(d, sentC.code!, 3300))
// @end
