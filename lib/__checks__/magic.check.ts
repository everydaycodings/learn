// Run: node lib/__checks__/magic.check.ts
// SHA-256 is checked against FIPS 180-4's example for "abc" and against node:crypto. HMAC-SHA-256 against RFC 4231 test case 2 (key "Jefe") and node:crypto.
// The rest pins this lesson's own numbers: the store's rules, the code maths and the "next" filter.
import assert from "node:assert/strict"
import { createHash, createHmac } from "node:crypto"
import { CodeStore, GENERIC, LinkStore, SendLimiter, ALICE, codeFrom, guessChance, hashToken, macCode, plainCode, pretend, safeNext, tokenFrom, hex } from "../magic.ts"
import { hmacSha256 } from "../hmac.ts"
import { fromText, toHex } from "../sha256.ts"

assert.equal(hashToken("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
assert.equal(hashToken("x".repeat(64)), createHash("sha256").update("x".repeat(64)).digest("hex"))
assert.equal(toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?"))), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")
assert.equal(macCode(ALICE, "041101"), createHmac("sha256", "magic-demo-key").update(`${ALICE}|041101`).digest("hex"))

const T1 = tokenFrom(pretend(1)), T2 = tokenFrom(pretend(2)), T3 = tokenFrom(pretend(3)), T4 = tokenFrom(pretend(4)), T5 = tokenFrom(pretend(5))
assert.equal(T1.length, 64)
console.log("T1", T1.slice(0, 16), "hash", hashToken(T1).slice(0, 16))

// --- links ---
const s = new LinkStore()
assert.equal(s.request(ALICE, "d-4f2a", T1, 0), GENERIC)
assert.equal(s.request("nobody@example.com", "d-1", T2, 0), GENERIC)
assert.equal(s.mails.length, 1)
assert.equal(s.rows[0].hash, hashToken(T1))
assert.ok(!JSON.stringify(s.rows).includes(T1))
assert.equal(s.preview(T1), "confirm page")
assert.equal(s.rows[0].used, false)
assert.deepEqual(s.confirm(T1, "d-4f2a", 30), { ok: true, why: "ok", user: ALICE })
assert.equal(s.confirm(T1, "d-4f2a", 31).why, "used")
assert.equal(s.confirm(T2, "d-4f2a", 31).why, "unknown")
s.request(ALICE, "d-4f2a", T2, 100)
assert.equal(s.confirm(T2, "d-9b11", 110).why, "device")
assert.equal(s.confirm(T2, "d-4f2a", 111).ok, true) // the wrong device did not burn it
s.request(ALICE, "d-4f2a", T3, 200)
assert.equal(s.confirm(T3, "d-4f2a", 200 + 600).why, "expired") // exactly at the end is already too late
// active limit: a 4th link removes the oldest live one
const l = new LinkStore()
for (const [i, t] of [T1, T2, T3, T4].entries()) l.request(ALICE, "d", t, i)
assert.equal(l.rows.length, 3)
assert.equal(l.confirm(T1, "d", 5).why, "unknown")
assert.equal(l.confirm(T4, "d", 5).ok, true)
// the mistakes
const bad = new LinkStore()
bad.request(ALICE, "d-4f2a", T5, 0)
assert.equal(bad.getSignsIn(T5, "scanner", 1).why, "device") // bound: a scanner has no cookie
const loose = new LinkStore(false)
loose.request(ALICE, "d-4f2a", T5, 0)
assert.equal(loose.getSignsIn(T5, "scanner", 1).ok, true)
assert.equal(loose.confirm(T5, "d-4f2a", 2).why, "used")
// login CSRF: Mallory's own link opened by Alice
const csrf = new LinkStore(false)
csrf.request("bob@example.com", "mallory-browser", T4, 0)
assert.equal(csrf.confirm(T4, "alice-browser", 5).ok, true)
const csrfBound = new LinkStore()
csrfBound.request("bob@example.com", "mallory-browser", T4, 0)
assert.equal(csrfBound.confirm(T4, "alice-browser", 5).why, "device")

// --- codes ---
assert.equal(codeFrom([0x1a, 0x2b, 0x3c, 0x4d]), "041101")
assert.equal(codeFrom([0, 0, 0, 7]), "000007")
assert.equal(codeFrom([255, 255, 255, 255]), String(4294967295 % 1e6).padStart(6, "0"))
const c = new CodeStore()
assert.equal(c.issue(ALICE, [0x1a, 0x2b, 0x3c, 0x4d], 0), "041101")
const out: string[] = []
for (const g of ["000000", "000001", "000002", "000003", "000004"]) out.push(c.check(ALICE, g, 10))
assert.deepEqual(out, ["wrong, 4 left", "wrong, 3 left", "wrong, 2 left", "wrong, 1 left", "wrong, locked"])
assert.equal(c.check(ALICE, "041101", 11), "locked")
c.issue(ALICE, [0x1a, 0x2b, 0x3c, 0x4d], 20)
assert.equal(c.check(ALICE, "041101", 21), `signed in as ${ALICE}`)
assert.equal(c.check(ALICE, "041101", 22), "already used")
c.issue(ALICE, [0x1a, 0x2b, 0x3c, 0x4d], 30)
assert.equal(c.check(ALICE, "041101", 30 + 600), "expired")
assert.equal(guessChance(6, 5), 5e-6)
// a leaked table: the plain hash of a 6-digit code falls to a search of 1,000,000 guesses
const leaked = plainCode(ALICE, "041101")
let found = ""
const t0 = Date.now()
for (let i = 0; i < 1e6; i++) { const g = String(i).padStart(6, "0"); if (createHash("sha256").update(`${ALICE}|${g}`).digest("hex") === leaked) { found = g; break } }
console.log("plain hash search found", found, "in ms", Date.now() - t0)
assert.equal(found, "041101")

// --- sending and next ---
const lim = new SendLimiter()
assert.deepEqual([0, 10, 20, 30].map((t) => lim.allow(t)), [true, true, true, false])
assert.equal(lim.allow(3601), true) // t=0 is out of the window
assert.equal(safeNext("/settings"), "/settings")
assert.equal(safeNext("/a?b=1#c"), "/a?b=1#c")
for (const bad of ["https://evil.example/", "//evil.example", "/\\evil.example", "/\t/evil.example", "/ok\r\nSet-Cookie: x=1", "evil.example", "", "/" + "a".repeat(200), 5, null]) assert.equal(safeNext(bad), "/")
console.log("ok", hex([1]))
