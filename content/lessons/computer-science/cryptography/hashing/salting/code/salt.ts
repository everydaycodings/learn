// A salted hash, a record that carries its salt, and the attack a salt stops. Node built-ins only.
// SHA-256 stands in for "a hash" so every step stays visible. It is NOT a password hash: see saltstore.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

const USERS = [ // four invented users; the salts are fixed so every run prints the same lines
  { name: "alice", password: "hunter2", salt: "5b1e0c7a9d3f42e8a6c1b07d94e2f358" },
  { name: "bob", password: "hunter2", salt: "c04a7e19b2d85f63e1a9047bd3c6285f" },
  { name: "carol", password: "2580", salt: "7d93f1a5c80e264b9a1d5e7f30c2b846" },
  { name: "dave", password: "dragon", salt: "e8216bd0a47c93f5128e6a0db95c7f31" },
]

// @step hash
function saltedHash(salt: Buffer, password: string): string {
  return createHash("sha256").update(salt).update(password).digest("hex") // @note The salt goes in front, then the password. An empty salt gives the plain, unsalted hash.
}

const newSalt = () => randomBytes(16) // @note A real site draws 16 fresh random bytes for every user. The demo users above use fixed salts so the output repeats.
void newSalt // not called in this demo
// @end

// @step record
function makeRecord(salt: Buffer, password: string): string {
  return `$s256$${salt.toString("hex")}$${saltedHash(salt, password)}` // @note The salt is stored right beside the hash. It is not a secret.
}
// @end

// @step verify
function verify(record: string, password: string): boolean {
  const [, tag, saltHex, want] = record.split("$") // @note The record starts with $, so the first piece is empty. Then come the name, the salt and the hash.
  const got = saltedHash(Buffer.from(saltHex, "hex"), password) // @note Use the salt from the record, never a global one.
  return tag === "s256" && timingSafeEqual(Buffer.from(got), Buffer.from(want)) // @note timingSafeEqual takes the same time wherever the strings differ.
}
// @end

const records = Object.fromEntries(USERS.map((u) => [u.name, makeRecord(Buffer.from(u.salt, "hex"), u.password)]))
const hashOf = (r: string) => r.split("$")[3]
const plain = USERS.map((u) => saltedHash(Buffer.alloc(0), u.password)) // what a table would hold with no salt at all
const yes = (b: boolean) => (b ? "True" : "False")
console.log("alice", records.alice)
console.log("bob  ", records.bob)
console.log("unsalted: alice and bob have equal hashes:", yes(plain[0] === plain[1]))
console.log("salted: alice and bob have equal hashes:", yes(hashOf(records.alice) === hashOf(records.bob)))
console.log("verify alice hunter2:", yes(verify(records.alice, "hunter2")))
console.log("verify alice hunter3:", yes(verify(records.alice, "hunter3")))

// @step attack
const DICTIONARY = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
  "master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars"]
const guesses = [...DICTIONARY, ...Array.from({ length: 10000 }, (_, n) => String(n).padStart(4, "0"))] // @note 24 common passwords, then every four-digit PIN: 10024 guesses.

const table = new Map(guesses.map((g) => [saltedHash(Buffer.alloc(0), g), g])) // @note Done once, before any theft: every guess hashed, kept as hash -> password.
console.log(`unsalted: table of ${guesses.length} hashes cracks`, plain.filter((h) => table.has(h)).length, "of 4") // @note One lookup per stolen hash. No hashing at all.
console.log("salted: same table cracks", Object.values(records).filter((r) => table.has(hashOf(r))).length, "of 4") // @note A salted hash is in nobody's table.

let hashes = 0, cracked = 0
for (const u of USERS) { // @note The attacker must start over for each user, because each has a different salt.
  const salt = Buffer.from(u.salt, "hex")
  for (const g of guesses) {
    hashes++
    if (saltedHash(salt, g) === hashOf(records[u.name])) cracked++ // @note We keep going after a hit so the count is a full pass over the guess list, the worst case.
  }
}
console.log(`salted: one table per user, ${hashes} hashes in all, cracks ${cracked} of 4`)
// @end
