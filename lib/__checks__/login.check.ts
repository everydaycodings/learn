// Run: node lib/__checks__/login.check.ts
// PBKDF2 is checked against RFC 7914 section 11 vectors and node:crypto; every other number in the lesson is pinned here.
import assert from "node:assert/strict"
import { createHash, pbkdf2Sync } from "node:crypto"
import { pbkdf2, fromText, toHex } from "../password.ts"
import { ACCOUNTS, ALICE, ALICE_RECORD, DEMO_ITER, DEMO_SALTS, ITER, LAB_ITER, NAIVE, OLD_ITER, RESET_TOKEN, RESET_TTL, Server, attacks, checkNew, oldRule, delayAfter, guessesWithin, hashPassword, issueReset, makeRecord, needsUpgrade, normalize, parseRecord, redeem, tokenHash, verifyRecord, workFor } from "../login.ts"

// RFC 7914 section 11: PBKDF2-HMAC-SHA-256 ("passwd", "salt", c=1, 64 bytes) starts 55ac046e56e3089fec1691c22544b605
assert.equal(toHex(pbkdf2(fromText("passwd"), fromText("salt"), 1, 64)).slice(0, 32), "55ac046e56e3089fec1691c22544b605")
assert.equal(toHex(pbkdf2(fromText("Password"), fromText("NaCl"), 80000, 64)).slice(0, 32), "4ddcd8f60b98be21830cee5ef22701f9") // RFC 7914 section 11, second vector
const nodeHex = (pw: string, salt: string, c: number) => pbkdf2Sync(pw, Buffer.from(salt, "hex"), c, 32, "sha256").toString("hex")
assert.equal(hashPassword("abc", ALICE.salt, 300), nodeHex("abc", ALICE.salt, 300))
// alice's stored hash at the real cost, from node:crypto (OpenSSL), not from lib
assert.equal(nodeHex(ALICE.password, ALICE.salt, ITER), ALICE.hash)
assert.equal(ALICE_RECORD, `$pbkdf2-sha256$i=600000$${ALICE.salt}$${ALICE.hash}`)
assert.deepEqual(parseRecord(ALICE_RECORD), { algo: "pbkdf2-sha256", iter: 600000, salt: ALICE.salt, hash: ALICE.hash })
assert.equal(parseRecord("not a record"), null)

// verify, with a small cost so the check is quick
const demo = makeRecord(ALICE.password, ALICE.salt, DEMO_ITER)
assert.ok(verifyRecord(demo, ALICE.password))
assert.ok(!verifyRecord(demo, ALICE.password + "x"))
assert.ok(!verifyRecord(demo, ""))
assert.ok(!verifyRecord(demo.replace("pbkdf2-sha256", "md5"), ALICE.password))
assert.ok(!verifyRecord("garbage", ALICE.password))
// the stolen hash typed as the password is refused
assert.ok(!verifyRecord(demo, parseRecord(demo)!.hash))
// two different salts, two different records for one password
assert.notEqual(makeRecord("same", DEMO_SALTS[0], 5), makeRecord("same", DEMO_SALTS[1], 5))
// upgrade
assert.ok(needsUpgrade(makeRecord("x", ALICE.salt, OLD_ITER)) && !needsUpgrade(ALICE_RECORD) && needsUpgrade("junk"))

// sign-up rules (NIST SP 800-63B-4 3.1.1.2: 15 characters alone, no composition rules, blocklist, normalise to NFC)
assert.equal(ALICE.password.length, 22)
assert.equal(checkNew(ALICE.password), "ok")
assert.equal(checkNew("Tr0ub4dor&3"), "too short: 11 of at least 15 characters")
assert.equal(checkNew("aaaaaaaaaaaaaaaa"), "ok") // long and silly passes: only a blocklist could catch the pattern
assert.equal(checkNew("correct horse battery staple"), "on the blocklist of known passwords")
assert.equal(checkNew("x".repeat(129)), "too long: 129 of at most 128 characters")
assert.equal(checkNew("a".repeat(128)), "ok")
assert.equal(normalize("e\u0301"), "\u00e9")
assert.equal(hashPassword("caf\u00e9-au-lait-noir", DEMO_SALTS[0], 3), hashPassword("cafe\u0301-au-lait-noir", DEMO_SALTS[0], 3))
assert.equal(checkNew("cafe\u0301-au-lait-noir"), "ok")

assert.deepEqual(["Tr0ub4dor&3", ALICE.password, "aaaaaaaaaaaaaaaa", "Correct-Horse-9"].map(oldRule), [true, false, false, true])

// work per attempt
const none = { dummy: false, pad: false }
assert.equal(workFor(null, none), 0)
assert.equal(workFor(null, { dummy: true, pad: false }), ITER)
assert.equal(workFor(OLD_ITER, { dummy: true, pad: false }), OLD_ITER) // a dummy alone leaves old accounts standing out
assert.equal(workFor(OLD_ITER, { dummy: true, pad: true }), ITER)
assert.equal(workFor(ITER, { dummy: true, pad: true }), ITER)

// throttling numbers
assert.deepEqual([4, 5, 6, 7, 10, 20].map(delayAfter), [0, 1, 2, 4, 32, 3600])
const g = (s: number) => [guessesWithin(s, "none"), guessesWithin(s, "lockout"), guessesWithin(s, "backoff")]
assert.deepEqual(g(60), [601, 5, 10])
assert.deepEqual(g(3600), [36001, 35, 16])
console.log("guesses in 1 minute / hour / day / week (none, lockout, backoff):", [60, 3600, 86400, 604800].map(g).map((r) => r.join("/")).join("  "))

// reset tokens
assert.equal(RESET_TOKEN.length, 64)
const r0 = issueReset(RESET_TOKEN, 1000)
assert.equal(r0.hash, createHash("sha256").update(RESET_TOKEN).digest("hex"))
assert.equal(r0.expires, 1000 + RESET_TTL)
assert.equal(redeem(r0, RESET_TOKEN, 1000 + RESET_TTL), "ok")
assert.equal(redeem(r0, RESET_TOKEN, 1000 + RESET_TTL + 1), "expired")
assert.equal(redeem({ ...r0, used: true }, RESET_TOKEN, 1001), "used")
assert.equal(redeem(r0, RESET_TOKEN.slice(1) + "0", 1001), "wrong token")
assert.equal(redeem(r0, r0.hash, 1001), "wrong token") // the stored hash typed as the token does not work
assert.notEqual(tokenHash("a"), tokenHash("b"))

// the lab: naive server leaks all three ways, each fix closes one hole, in the state a real site is in (bob stored at the old cost)
const closed = (f: Parameters<typeof attacks>[0]) => attacks(f).map((a) => a.closed)
assert.deepEqual(closed(NAIVE), [false, false, false])
assert.deepEqual(attacks(NAIVE)[0].found, ["alice", "bob"])
assert.deepEqual(attacks(NAIVE)[1].found, ["alice", "bob"])
assert.deepEqual(closed({ ...NAIVE, same: true }), [true, false, false])
assert.deepEqual(closed({ same: true, dummy: true, pad: false, throttle: false }), [true, false, false]) // dummy alone: bob (old cost) still stands out
assert.deepEqual(attacks({ same: true, dummy: true, pad: false, throttle: false })[1].found, ["bob"])
assert.deepEqual(closed({ same: true, dummy: true, pad: true, throttle: false }), [true, true, false])
assert.deepEqual(closed({ same: true, dummy: true, pad: true, throttle: true }), [true, true, true])
assert.equal(attacks(NAIVE)[2].lines[0], "bob's password found at guess 7: sunshine")
assert.equal(attacks({ ...NAIVE, throttle: true })[2].lines[0], "12 guesses, 7 of them refused: nothing found")
// throttling must cover names that do not exist, or the "too many attempts" text itself shows who exists
const s = new Server({ ...NAIVE, same: true, throttle: true })
for (let i = 0; i < 5; i++) s.login("zz-nobody", "x")
assert.equal(s.login("zz-nobody", "x").text, "Too many attempts. Try again later.")
assert.equal(ACCOUNTS.length, 2)
assert.equal(LAB_ITER, 8)
console.log("login.check ok")
