// Checks lib/authn.ts against published vectors. Run with: node lib/__checks__/authn.check.ts
import assert from "node:assert/strict"
import * as a from "../authn.ts"
import { hmacSha256, toHex, fromText } from "../hmac.ts"

// RFC 7617 section 2: user "Aladdin", password "open sesame".
assert.equal(a.basicHeader("Aladdin", "open sesame"), "Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==")
assert.deepEqual(a.parseBasic("Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ=="), ["Aladdin", "open sesame"])
// RFC 4648 section 10 base64 vectors.
for (const [t, b] of [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]]) {
  assert.equal(a.base64(fromText(t)), b)
  assert.deepEqual(a.unbase64(b), fromText(t))
}
// RFC 4231 test case 2: HMAC-SHA-256 with key "Jefe".
assert.equal(toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?"))), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")

// Parsing edge cases: the first colon splits, a password may hold colons, bad input gives null.
assert.deepEqual(a.parseBasic(a.basicHeader("alice", "a:b:c")), ["alice", "a:b:c"])
assert.deepEqual(a.parseBasic(a.basicHeader("alice", "")), ["alice", ""])
assert.equal(a.parseBasic("Basic !!!!"), null)
assert.equal(a.parseBasic("Bearer YWxpY2U6bGFudGVybi01ZTdi"), null)
assert.equal(a.parseBasic("Basic " + a.base64(fromText("nocolon"))), null)
assert.equal(a.parseBasic(""), null)
assert.equal(a.parseBasic("Basic"), null)
assert.equal(a.basicServer(null), 401)
assert.equal(a.basicServer(a.basicHeader("alice", "wrong")), 401)
assert.equal(a.basicServer(a.basicHeader("alice", a.SECRET)), 200)

// The running example's values (printed by the listings too).
assert.equal(a.basicHeader(a.USER, a.SECRET), "Basic YWxpY2U6bGFudGVybi01ZTdi")
assert.equal(a.respond(a.SECRET, a.USER, "n-7f3a9c"), "473401f8a26d474960ebfcae134509af3ced3fea4ed4d56ddc9ae021bd607e4e")
assert.equal(a.respond(a.SECRET, a.USER, "n-2d81e4"), "7d193d848f92ef8d689e9990490228b65e7879452502c7e71e3c846220a1d262")

// Status codes: 401 not authenticated, 403 authenticated but not allowed.
assert.deepEqual([a.statusFor(false, true), a.statusFor(true, false), a.statusFor(true, true), a.statusFor(false, false)], [401, 403, 200, 401])

// Factors: two passwords are one factor; password plus phone code are two.
assert.deepEqual(a.factors(["password", "password2"]), ["know"])
assert.deepEqual(a.factors(["password", "question", "password2"]), ["know"])
assert.deepEqual(a.factors(["password", "code"]), ["know", "have"])
assert.equal(a.factors([]).length, 0)
assert.equal(a.stopped(["password", "password2"], "phishing"), false)
assert.equal(a.stopped(["password", "code"], "stuffing"), true)
assert.equal(a.stopped(["password", "code"], "phishing"), false)
assert.equal(a.stopped(["password", "fingerprint"], "phishing"), true)
for (const p of a.PROOFS) assert.equal(a.stopped([p.id], "theft"), false) // no proof helps after login

// Challenge-response: the real answer is accepted once, a replay is refused, a wrong answer, an unknown or a spent nonce is refused.
const s = a.makeServer()
const n1 = s.challenge(), n2 = s.challenge()
const r1 = a.respond(a.SECRET, a.USER, n1)
assert.equal(s.login(n1, r1), "accepted")
assert.equal(s.login(n1, r1), "already used")
assert.equal(s.login(n2, r1), "bad response") // an answer to challenge 1 does not fit challenge 2
assert.equal(s.login(n2, a.respond(a.SECRET, a.USER, n2)), "already used") // one try per nonce
assert.equal(s.login("n-c05b17", a.respond(a.SECRET, a.USER, "n-c05b17")), "unknown challenge") // never issued
assert.equal(s.login("", ""), "unknown challenge")
assert.equal(a.verify(a.SECRET, a.USER, [n1], [], n1, ""), "bad response")
assert.equal(a.verify(a.SECRET, "bob", [n1], [], n1, r1), "bad response") // the user name is part of what is answered
// Offline guessing finds a weak secret and misses the strong one.
assert.equal(a.guessOffline("n-7f3a9c", a.respond("sunshine1", a.USER, "n-7f3a9c"), a.WORDLIST), "sunshine1")
assert.equal(a.guessOffline("n-7f3a9c", a.respond(a.SECRET, a.USER, "n-7f3a9c"), a.WORDLIST), null)

// Lab verdicts.
assert.equal(a.lab("basicHttp", "read").won, true)
assert.equal(a.lab("basicHttp", "replay").won, true)
assert.equal(a.lab("basicHttps", "read").won, false)
assert.equal(a.lab("challenge", "replay").won, false)
assert.match(a.lab("challenge", "replay").why, /already used/)
console.log("authn: ok")
