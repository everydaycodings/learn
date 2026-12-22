// The server side of alice's second factor: replay, a limit on wrong guesses, recovery codes stored hashed, and a phishing relay. Node built-ins only.
import { createHash, createHmac, timingSafeEqual } from "node:crypto"

const KEY = Buffer.from("3a9c5e71b04d82f6c1e7a09b5d3f2468ace01357", "hex") // alice's 20-byte secret
const NOW = 1700000000 // the moment alice types her code: 20 seconds into step 56666666
const LIMIT = 5 // wrong submissions before the account locks
const WINDOW = 1 // steps either side of now that are accepted

function hotp(key: Buffer, counter: number): string {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac("sha1", key).update(msg).digest()
  const offset = digest[19] & 0x0f
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** 6).padStart(6, "0")
}

// @step account
type Account = { lastStep: number; fails: number; locked: boolean; recovery: Set<string> }

function recoveryHash(code: string): string {
  const clean = code.replaceAll("-", "").toUpperCase()
  return createHash("sha256").update(clean).digest("hex") // @note Recovery codes are random with 80 bits, so a fast hash is enough. A password would need a slow one.
}

const newAccount = (): Account => ({ lastStep: -1, fails: 0, locked: false, recovery: new Set([recoveryHash("ZK4M-7QP2-VN8T-XH3R")]) }) // @note Only hashes are stored. A stolen database does not give working codes.
// @end

// @step login
function secondFactor(acct: Account, code: string, now: number): string {
  if (acct.locked) return "locked" // @note Checked first: a locked account does not even look at the code, so a guess cannot be confirmed.
  const here = Math.floor(now / 30)
  for (let step = here - WINDOW; step <= here + WINDOW; step++) {
    const want = Buffer.from(hotp(KEY, step))
    const got = Buffer.from(code)
    if (want.length === got.length && timingSafeEqual(want, got) && step > acct.lastStep) { // @note A step at or below lastStep was used already.
      acct.lastStep = step
      acct.fails = 0
      return `accepted step ${step}`
    }
  }
  acct.fails++ // @note A wrong code and a replayed code both count as failures.
  if (acct.fails >= LIMIT) acct.locked = true
  return "refused"
}

function redeemRecovery(acct: Account, code: string): string {
  const h = recoveryHash(code)
  if (acct.recovery.delete(h)) return "accepted" // @note Single use: it is removed the moment it works.
  return "refused"
}
// @end

// @step demo
const show = (label: string, value: string) => console.log(`${label.padEnd(26)} : ${value}`)

const typed = hotp(KEY, Math.floor(NOW / 30)) // what alice reads from her app and types into the fake page
const a = newAccount()
show("relay, 12 s after typing", secondFactor(a, typed, NOW + 12))
show("alice's own submit", secondFactor(a, typed, NOW + 13)) // @note The attacker used the code first, so alice's genuine attempt is the replay.
const b = newAccount()
show("relay, 45 s after typing", secondFactor(b, typed, NOW + 45))
const c = newAccount()
let guesses = 0
for (let g = 0; g < 1000000; g++) {
  guesses++
  secondFactor(c, String(g).padStart(6, "0"), NOW) // @note The attacker counts up from 000000. A code that matches would be accepted, so the limit has to stop it.
  if (c.locked || c.fails === 0) break
}
show("brute force, limit 5", c.locked ? `locked after ${guesses} guesses` : "got in")
show("chance in those guesses", `${guesses * (2 * WINDOW + 1)} in 1000000`)
show("alice's right code now", secondFactor(c, hotp(KEY, Math.floor(NOW / 30)), NOW))
const d = newAccount()
show("stored recovery hash", [...d.recovery][0].slice(0, 16) + "...")
show("recovery code", redeemRecovery(d, "zk4m-7qp2-vn8t-xh3r"))
show("recovery code again", redeemRecovery(d, "ZK4M-7QP2-VN8T-XH3R"))
// @end
