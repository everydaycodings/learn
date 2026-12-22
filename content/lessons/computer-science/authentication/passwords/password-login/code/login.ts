// A password login: sign-up rules, a stored record, a sign-in that tells nothing, an upgrade at the next login, a throttle. Node built-ins only.
// OWASP prefers Argon2id. PBKDF2 is used here because all five languages can do it with the standard tools, and it is the FIPS-approved choice.
import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto"

const ITER = 600_000 // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Raise it over time; every record says which cost it was made with.
const OLD_ITER = 100_000 // @note What an account made years ago may still use.
const FREE_TRIES = 5 // @note Failures allowed before the account refuses to answer for a while.
const BLOCKLIST = new Set(["correct horse battery staple", "password1234567"]) // @note A real one is a list of millions of breached and common passwords.
const GUESSES = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"]

type Db = Record<string, string>
type Reply = [boolean, string, number]
const pbkdf2 = (password: string, salt: Buffer, iterations: number) => pbkdf2Sync(password, salt, iterations, 32, "sha256")

// @step register
function checkNew(password: string): string {
  const n = [...password].length // @note Count characters, not bytes. This listing uses plain ASCII; real input is normalised to Unicode NFC first.
  if (n < 15) return "too short" // @note NIST SP 800-63B-4: at least 15 characters when the password is the only factor.
  if (n > 128) return "too long" // @note Allow at least 64. A cap stops someone sending a megabyte to be hashed.
  if (BLOCKLIST.has(password.toLowerCase())) return "blocklist" // @note Refuse known passwords. There are no rules about capitals, digits or symbols.
  return "ok"
}

function makeRecord(password: string, iterations: number): string {
  const salt = randomBytes(16) // @note A new random salt for every password, every time it is set.
  return `$pbkdf2-sha256$i=${iterations}$${salt.toString("hex")}$${pbkdf2(password, salt, iterations).toString("hex")}` // @note One record holds the algorithm, the cost, the salt and the hash.
}

function register(db: Db, name: string, password: string): string {
  const why = checkNew(password)
  if (why === "ok") db[name] = makeRecord(password, ITER)
  return why
}
// @end

const DUMMY = makeRecord("a password nobody types", ITER) // @note Made once at start-up, at today's cost. It is only ever used to burn time.

// @step check
function check(db: Db, name: string, password: string, pad = true): Reply {
  const rec = db[name]
  const [, , i, saltHex, want] = (rec ?? DUMMY).split("$") // @note An unknown name borrows the dummy record, so it takes the same path as a known one.
  const iterations = Number(i.slice(2)) // @note The record says which cost it was made with, so old and new records both work.
  const salt = Buffer.from(saltHex, "hex")
  const got = pbkdf2(password, salt, iterations)
  let work = iterations
  if (pad && iterations < ITER) {
    pbkdf2(password, salt, ITER - iterations) // @note An old, cheaper record would answer faster and give itself away. Top it up to today's cost.
    work = ITER
  }
  if (rec === undefined || !timingSafeEqual(got, Buffer.from(want, "hex"))) { // @note Compare in constant time, and refuse an unknown name here, after the work was done.
    return [false, "wrong user or password", work] // @note One answer for every failure.
  }
  if (iterations < ITER) db[name] = makeRecord(password, ITER) // @note The right password is in hand, so store it again at today's cost. Never re-hash the stored hash.
  return [true, "welcome", work]
}
// @end

// @step throttle
function login(db: Db, fails: Record<string, number>, name: string, password: string): Reply {
  if ((fails[name] ?? 0) >= FREE_TRIES) return [false, "try again later", 0] // @note Counted for every name typed, real or not, so the refusal does not show who exists.
  const reply = check(db, name, password)
  fails[name] = reply[0] ? 0 : (fails[name] ?? 0) + 1
  return reply
}
// @end

function naive(db: Db, name: string, password: string): Reply { // the login to attack: quick exit, two messages, no limit
  const rec = db[name]
  if (rec === undefined) return [false, "no such user", 0]
  const [, , i, saltHex, want] = rec.split("$")
  const ok = pbkdf2(password, Buffer.from(saltHex, "hex"), Number(i.slice(2))).toString("hex") === want
  return [ok, ok ? "welcome" : "wrong password", Number(i.slice(2))]
}

function fresh(): Db {
  const db: Db = {}
  register(db, "alice", "violet-teapot-marsh-47")
  db.bob = makeRecord("sunshine", OLD_ITER)
  return db
}

for (const [label, pw] of [['"Tr0ub4dor&3"', "Tr0ub4dor&3"], ['"correct horse battery staple"', "correct horse battery staple"], ["129 characters", "x".repeat(129)], ['"violet-teapot-marsh-47"', "violet-teapot-marsh-47"]]) {
  console.log(`policy ${label}: ${checkNew(pw)}`)
}
let db = fresh()
const [, algo, iField, saltHex, hashHex] = db.alice.split("$")
console.log(`record parts: algo=${algo} ${iField} salt=${saltHex.length / 2} bytes hash=${hashHex.length / 2} bytes`)
const py = (b: boolean) => (b ? "True" : "False")
for (const [label, name, pw] of [["right password", "alice", "violet-teapot-marsh-47"], ["wrong password", "alice", "violet-teapot-marsh-48"], ["unknown user", "nobody", "violet-teapot-marsh-47"]]) {
  const [ok, message, work] = check(db, name, pw)
  console.log(`${label}: ${py(ok)} ${message}, work ${work}`)
}
console.log(`old account, wrong password, dummy only: work ${check(db, "bob", "nope", false)[2]}`)
console.log(`old account, wrong password, padded: work ${check(db, "bob", "nope")[2]}`)
const [okBob, messageBob] = check(db, "bob", "sunshine")
console.log(`old account, right password: ${py(okBob)} ${messageBob}, now stored at ${db.bob.split("$")[2]}`)
console.log(`stored hash typed as the password: ${py(check(db, "alice", hashHex)[0])}`)
db = fresh()
console.log(`attack 1, naive: alice -> ${naive(db, "alice", "x")[1]}, nobody -> ${naive(db, "nobody", "x")[1]}`)
console.log(`attack 1, fixed: alice -> ${check(db, "alice", "x")[1]}, nobody -> ${check(db, "nobody", "x")[1]}`)
console.log(`attack 2, naive work: alice ${naive(db, "alice", "x")[2]}, nobody ${naive(db, "nobody", "x")[2]}`)
console.log(`attack 2, fixed work: alice ${check(db, "alice", "x")[2]}, nobody ${check(db, "nobody", "x")[2]}`)
const found = GUESSES.findIndex((g) => naive(db, "bob", g)[0]) + 1
console.log(`attack 3, naive: found "${GUESSES[found - 1]}" at guess ${found}`)
const fails: Record<string, number> = {}
let refused = 0
let hit = false
for (const g of GUESSES) {
  const [ok, message] = login(db, fails, "bob", g)
  if (message === "try again later") refused++
  hit = hit || ok
}
console.log(`attack 3, throttled: ${GUESSES.length} guesses, ${refused} refused, ${hit ? "found" : "nothing found"}`)
