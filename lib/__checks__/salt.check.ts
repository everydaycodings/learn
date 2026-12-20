// Run: node lib/__checks__/salt.check.ts
// SHA-256 itself is checked in sha256.check (FIPS 180-4 vectors); here it is cross-checked with node:crypto, and the lesson's own numbers are pinned.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { DICTIONARY, GUESSES, RAINBOW_LEN, RAINBOW_STARTS, attackCost, SCHEMES, USERS, chain, fromHex, fromText, guessNumber, hashHex, lab, lookup, pin, rainbowTable, record, reduce, runAttack, saltedHash, verify } from "../salt.ts"

const node = (b: Buffer) => createHash("sha256").update(b).digest("hex")
// FIPS 180-4 / NIST example: SHA-256("abc")
assert.equal(hashHex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
for (const u of USERS) {
  assert.equal(saltedHash(fromHex(u.salt), u.password), node(Buffer.concat([Buffer.from(u.salt, "hex"), Buffer.from(u.password)])))
  assert.equal(u.salt.length, 32) // 16 bytes
}
assert.equal(saltedHash([], "hunter2"), node(Buffer.from("hunter2")))

// the stolen table: equal passwords, equal hashes, unless salted
assert.equal(saltedHash([], USERS[0].password), saltedHash([], USERS[1].password))
assert.notEqual(saltedHash(fromHex(USERS[0].salt), "hunter2"), saltedHash(fromHex(USERS[1].salt), "hunter2"))

// records
const rec = record(fromHex(USERS[0].salt), "hunter2")
assert.equal(rec, "$s256$5b1e0c7a9d3f42e8a6c1b07d94e2f358$15c9ed2f8edf22e448b7597f8e60718337d8d3cab31d77460e00edd36d592601")
assert.ok(verify(rec, "hunter2") && !verify(rec, "hunter3") && !verify(rec.replace("s256", "md5"), "hunter2"))

// the attack, run for real
assert.equal(DICTIONARY.length, 24)
assert.equal(GUESSES.length, 10024)
assert.equal(guessNumber("hunter2"), 17)
assert.equal(guessNumber("dragon"), 5)
assert.equal(guessNumber("2580"), 24 + 2580 + 1)
const plain = runAttack(USERS, false), salted = runAttack(USERS, true)
assert.equal(plain.hashes, 10024)
assert.equal(salted.hashes, 40096)
for (const r of [plain, salted]) assert.deepEqual(Object.entries(r.cracked).sort(), USERS.map((u) => [u.name, u.password]).sort())

// the rainbow table
assert.equal(reduce("00000000" + "0".repeat(56), 7), "0007")
assert.equal(reduce("0000270f" + "0".repeat(56), 1), "0000") // 9999 + 1 wraps around the clock
const c = chain("4200", RAINBOW_LEN)
assert.equal(c.length, 100)
assert.equal(c[1], "3380")
assert.equal(c[49], "2580")
const t = rainbowTable()
assert.equal(t.ends.size, 107) // 200 chains, but some run into each other and end on the same PIN
const hit = lookup(t, hashHex("2580"))
assert.deepEqual(hit, { pin: "2580", hashes: 3475, col: 49, start: "4200", falseAlarms: 22 })
// every found PIN really hashes to the target, and about four in five are found
let found = 0
for (let n = 0; n < 10000; n += 97) {
  const r = lookup(t, hashHex(pin(n)))
  if (r.pin !== null) { assert.equal(hashHex(r.pin), hashHex(pin(n))); found++ }
}
assert.equal(found, 85)
// a salted hash of the same PIN is not in the table's reach
assert.equal(lookup(t, saltedHash(fromHex(USERS[2].salt), "2580")).pin, null)

// bad salting choices
const L = Object.fromEntries(SCHEMES.map((s) => [s.id, lab(s.id, 4)]))
assert.equal(L.none.equalShown && L.global.equalShown && L.reused.equalShown, true)
assert.equal(L.username.equalShown || L.short.equalShown || L.random.equalShown, false)
assert.equal(L.none.hashes, 10024)
assert.equal(L.global.hashes, 10024) // one salt: one table serves everyone
assert.equal(L.random.hashes, 40096)
assert.equal(lab("short", 1_000_000).hashes, 256 * 10024)
assert.equal(lab("random", 1_000_000).hashes, 1_000_000 * 10024)
assert.deepEqual(fromText("alice"), [97, 108, 105, 99, 101])
// the lesson's reasons, tested
// 1. one reduction for every column makes chains that meet stay together: 200 chains cover only 1,725 PINs, against 7,689
const cover = (step: (p: string, c: number) => string) => {
  const seen = new Set<string>()
  for (const s of RAINBOW_STARTS) { let p = s; seen.add(p); for (let c = 0; c < RAINBOW_LEN - 1; c++) { p = step(p, c); seen.add(p) } }
  return seen.size
}
assert.equal(cover((p) => reduce(hashHex(p), 0)), 1725)
assert.equal(cover((p, c) => reduce(hashHex(p), c)), 7689)
// 2. joining salt and password as text loses the boundary when salts vary in length
assert.equal(saltedHash(fromText("ab"), "cd1"), saltedHash(fromText("abc"), "d1"))
assert.equal(saltedHash(fromText("ab"), "cd1"), hashHex("abcd1"))
// 3. password first, salt second is a different hash
assert.notEqual(hashHex("hunter2" + USERS[0].salt), saltedHash(fromHex(USERS[0].salt), "hunter2"))
// 4. the storage figures in the lesson
assert.equal(10000 * 32, 320000)
assert.equal(RAINBOW_STARTS.length * 8, 1600)
assert.equal(attackCost(GUESSES.length, 1_000_000, true), 10_024_000_000)
// 5. birthday numbers in the salt-length note: 4-byte salts, a million users, about 116 pairs; 16-byte salts, a billion users
assert.equal(Math.round((1e6 * 1e6) / (2 * 2 ** 32)), 116)
assert.ok(1e9 * 1e9 / (2 * 2 ** 128) < 1.5e-21 && 1e9 * 1e9 / (2 * 2 ** 128) > 1.4e-21)
assert.equal(26 ** 8, 208827064576)
console.log("salt ok")
