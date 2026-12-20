// Register, log in, and upgrade the cost at the next login, with scrypt. Node built-ins only.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"

const WANT = 14 // @note The cost we want today: scrypt with N = 2^14, which needs 16 MiB for each hash. Raise it when your servers allow.
const db = new Map<string, string>() // @note The "database": user name to one record string. Everything needed to check a password is inside it.
let hashes = 0 // @note Counts hash computations, so the output can show that an unknown user costs the same as a known one.

function derive(password: string, salt: Buffer, ln: number): Buffer {
  hashes++
  return scryptSync(password, salt, 32, { N: 2 ** ln, r: 8, p: 1, maxmem: 2 ** 26 }) // @note The password hash. The salt is a separate input, and N, r and p are the cost settings.
}

// @step register
function makeRecord(password: string, ln: number): string {
  const salt = randomBytes(16) // @note A fresh random 16-byte salt for every record, including every time the cost is raised.
  return `$scrypt$ln=${ln},r=8,p=1$${salt.toString("hex")}$${derive(password, salt, ln).toString("hex")}` // @note The cost and the salt travel inside the record, so old records keep working after you change WANT.
}

function register(user: string, password: string, ln: number) {
  db.set(user, makeRecord(password, ln))
}
// @end

// @step verify
const costOf = (record: string) => Number(record.split("$")[2].split(",")[0].replace("ln=", ""))

function check(record: string, password: string): boolean {
  const [, scheme, , saltHex, want] = record.split("$") // @note A record has five pieces, the first one empty: $scheme$cost$salt$hash.
  const got = derive(password, Buffer.from(saltHex, "hex"), costOf(record)) // @note Derive again with the cost and salt stored in the record, not with today's settings.
  return scheme === "scrypt" && timingSafeEqual(got, Buffer.from(want, "hex")) // @note Compare in constant time, so the time taken does not tell how many characters matched.
}
// @end

// @step login
const DUMMY = makeRecord("no such user", WANT) // @note A real record for a password nobody has. Unknown names are checked against it, so they cost the same time as records at today's cost. Records still at an older, lower cost answer faster: wrap them, as the text explains.

function login(user: string, password: string): boolean {
  const record = db.get(user)
  if (record === undefined) {
    check(DUMMY, password) // @note Do the whole expensive step even though the answer is already no. A fast refusal would tell an attacker which names exist.
    return false
  }
  if (!check(record, password)) return false
  if (costOf(record) < WANT) { // @note Only now do we hold the real password for a moment: the one time we can re-hash it.
    db.set(user, makeRecord(password, WANT)) // @note Replace the record with one at today's cost and a new salt. The user notices nothing.
  }
  return true
}
// @end

const word = (ok: boolean) => (ok ? "accepted" : "refused")
register("alice", "hunter2", 12)
console.log(`alice registered at cost ${costOf(db.get("alice")!)}`)
console.log(`wrong password : ${word(login("alice", "hunter3"))}, cost stays ${costOf(db.get("alice")!)}`)
console.log(`right password : ${word(login("alice", "hunter2"))}, cost now ${costOf(db.get("alice")!)}`)
console.log(`right again    : ${word(login("alice", "hunter2"))}, cost stays ${costOf(db.get("alice")!)}`)
const before = hashes
console.log(`unknown user   : ${word(login("mallory", "hunter2"))}, hashes computed: ${hashes - before}`)
console.log("same password, two records equal:", makeRecord("hunter2", WANT) === makeRecord("hunter2", WANT) ? "True" : "False")
