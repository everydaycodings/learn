// Run: node lib/__checks__/csrf.check.ts
// HMAC-SHA-256 is checked against RFC 4231 test case 2 (https://www.rfc-editor.org/rfc/rfc4231.html). Safe methods are the ones in RFC 9110 section 9.2.1.
// The Sec-Fetch-Site decision is compared with the order of checks in Go's net/http CrossOriginProtection (Go 1.25, src/net/http/csrf.go) and with the
// OWASP CSRF Prevention Cheat Sheet. The rest pins this lesson's own numbers.
import assert from "node:assert/strict"
import { fromText, hmacSha256, toHex } from "../hmac.ts"
import {
  APP, ATTACKS, BOB_SID, DEFENCES, EVIL, KEY, POLICY, SAFE_METHODS, SIBLING, SID, TokenStore, checkNaive, checkSigned, cookieSent, ctEqual, decide, demoToken,
  isStateChanging, matrix, needsPreflight, originOf, registrable, relation, signToken, simulate, tagOf, type Req,
} from "../csrf.ts"

// --- HMAC: RFC 4231 test case 2 ---
assert.equal(toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?"))), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")

// --- methods ---
assert.deepEqual(SAFE_METHODS, ["GET", "HEAD", "OPTIONS", "TRACE"])
for (const m of ["GET", "HEAD", "OPTIONS", "TRACE"]) assert.equal(isStateChanging(m), false)
for (const m of ["POST", "PUT", "PATCH", "DELETE", "get", "", "CONNECT", undefined, null, 5]) assert.equal(isStateChanging(m), true)

// --- site versus origin ---
assert.equal(registrable("blog.example.com"), "example.com")
assert.equal(registrable("example.com"), "example.com")
assert.equal(registrable("evil.example"), "evil.example")
assert.equal(registrable("alice.github.io"), "alice.github.io") // github.io is a public suffix: every user is a site of their own
assert.equal(registrable("a.b.shop.co.uk"), "shop.co.uk")
assert.equal(registrable("unknown.zzz"), "unknown.zzz")
assert.equal(relation(APP, APP), "same-origin")
assert.equal(relation(SIBLING, APP), "same-site")
assert.equal(relation(EVIL, APP), "cross-site")
assert.equal(relation("http://example.com", APP), "cross-site") // another scheme: another site
assert.equal(relation("https://example.com:8443", APP), "same-site") // another port: same site, other origin
assert.equal(relation("https://alice.github.io", "https://bob.github.io"), "cross-site")
assert.equal(relation("https://example.com.evil.example", APP), "cross-site")
assert.equal(relation("", APP), "cross-site")
assert.equal(relation("null", APP), "cross-site")

// --- the cookie rule ---
for (const rel of ["same-origin", "same-site"] as const) for (const a of ["None", "Lax", "Strict"] as const) assert.equal(cookieSent(a, rel, "POST", true), true)
assert.equal(cookieSent("None", "cross-site", "POST", false), true)
assert.equal(cookieSent("Lax", "cross-site", "GET", true), true) // a link click
assert.equal(cookieSent("Lax", "cross-site", "POST", true), false) // a form post
assert.equal(cookieSent("Lax", "cross-site", "GET", false), false) // a picture or a fetch
assert.equal(cookieSent("Strict", "cross-site", "GET", true), false)

// --- tokens ---
assert.equal(demoToken(1), "383f464d545b626970777e858c939aa1")
assert.equal(demoToken(1).length, 32)
assert.equal(ctEqual("abc", "abc"), true)
for (const [a, b] of [["abc", "abd"], ["abc", "ab"], ["", "a"], ["abc", undefined], [undefined, undefined], ["abc", null], [5, 5]] as const) assert.equal(ctEqual(a, b), false)
assert.equal(ctEqual("", ""), true) // equal strings are equal; the callers refuse empty before comparing
{
  const s = new TokenStore()
  const alice = s.issue(SID), bob = s.issue(BOB_SID)
  assert.equal(alice, demoToken(1))
  assert.equal(s.issue(SID), alice) // one token per session, not per request
  assert.notEqual(alice, bob)
  assert.deepEqual(s.check(SID, alice), { ok: true, why: "token matches" })
  assert.deepEqual(s.check(SID, undefined), { ok: false, why: "token missing" })
  assert.deepEqual(s.check(SID, ""), { ok: false, why: "token missing" })
  assert.deepEqual(s.check(SID, bob), { ok: false, why: "wrong token" }) // a token from another session
  assert.deepEqual(s.check(SID, alice.toUpperCase()), { ok: false, why: "wrong token" })
  assert.deepEqual(s.check(SID, alice + "0"), { ok: false, why: "wrong token" })
  assert.deepEqual(s.check("ffffffffffffffffffffffffffffffff", alice), { ok: false, why: "no token for this session" })
  assert.deepEqual(s.check(undefined, undefined), { ok: false, why: "no token for this session" })
  assert.deepEqual(s.check("constructor", "x"), { ok: false, why: "no token for this session" })
}
{
  const rand = demoToken(7)
  const t = signToken(KEY, SID, rand)
  assert.equal(t, rand + "." + tagOf(KEY, SID, rand))
  assert.equal(t.length, 32 + 1 + 64)
  assert.deepEqual(checkSigned(KEY, SID, t, t), { ok: true, why: "token matches" })
  assert.equal(checkSigned(KEY, BOB_SID, t, t).why, "tag does not fit this session") // bound to the session
  assert.equal(checkSigned(KEY, SID, t, "").why, "token missing")
  assert.equal(checkSigned(KEY, SID, undefined, t).why, "token missing")
  assert.equal(checkSigned(KEY, SID, t, signToken(KEY, SID, demoToken(8))).why, "cookie and field differ")
  assert.equal(checkSigned(KEY, SID, "planted", "planted").why, "malformed token")
  assert.equal(checkSigned(KEY, SID, rand + "." + "0".repeat(64), rand + "." + "0".repeat(64)).why, "tag does not fit this session")
  assert.equal(checkSigned(KEY, "", t, t).why, "no session")
  assert.equal(checkSigned(fromText("another key"), SID, t, t).ok, false)
  // length prefixes: moving a character from one field to the other changes the tag
  assert.notEqual(tagOf(KEY, "ab", "c"), tagOf(KEY, "a", "bc"))
  assert.equal(checkNaive("planted", "planted").ok, true) // the naive scheme accepts anything that agrees with itself
  assert.equal(checkNaive("", "").ok, false)
  assert.equal(checkNaive("a", undefined).ok, false)
}

// --- preflight (MDN CORS guide: GET, HEAD or POST, safelisted headers, three content types) ---
assert.equal(needsPreflight("POST", "application/x-www-form-urlencoded", []), false) // a plain HTML form
assert.equal(needsPreflight("POST", "multipart/form-data; boundary=x", []), false)
assert.equal(needsPreflight("POST", "text/plain", []), false) // fetch with a text body: still simple
assert.equal(needsPreflight("GET", null, []), false)
assert.equal(needsPreflight("POST", "application/json", []), true)
assert.equal(needsPreflight("POST", "text/plain", ["X-CSRF-Token"]), true) // a custom header
assert.equal(needsPreflight("POST", "text/plain", ["Accept"]), false)
assert.equal(needsPreflight("DELETE", null, []), true)
assert.equal(needsPreflight("PUT", "text/plain", []), true)

// --- the decision ---
const R = (method: string, secFetchSite: string | null, origin: string | null, referer: string | null = null): Req => ({ method, secFetchSite, origin, referer })
const d = (r: Req, p = POLICY) => decide(r, p)
assert.deepEqual(d(R("GET", "cross-site", null)), { allow: true, why: "safe method, nothing to protect" })
assert.equal(d(R("POST", "same-origin", APP)).allow, true)
assert.equal(d(R("POST", "none", null)).allow, true)
assert.equal(d(R("POST", "cross-site", EVIL)).why, "Sec-Fetch-Site: cross-site")
assert.equal(d(R("POST", "same-site", SIBLING)).allow, false) // strict
assert.equal(d(R("POST", "same-site", SIBLING), { ...POLICY, sameSite: "allow" }).allow, true)
assert.equal(d(R("POST", "bogus", APP)).allow, false) // an unknown value is not trusted, even with a good Origin
assert.equal(d(R("POST", "cross-site", "https://pay.example.org"), { ...POLICY, trusted: ["https://pay.example.org"] }).allow, true)
assert.equal(d(R("POST", "cross-site", "https://pay.example.org.evil.example"), { ...POLICY, trusted: ["https://pay.example.org"] }).allow, false)
assert.equal(d(R("POST", null, APP)).why, "Origin matches")
assert.equal(d(R("POST", null, EVIL)).why, "Origin is https://evil.example")
assert.equal(d(R("POST", null, "null")).why, "Origin is null") // sandboxed frames and no-referrer forms
assert.equal(d(R("POST", null, APP + ".evil.example")).allow, false) // a prefix is not a match
assert.equal(d(R("POST", null, "https://EXAMPLE.com")).allow, false) // browsers send lower case; anything else is not an exact match
assert.equal(d(R("POST", null, null, APP + "/account?x=1")).why, "Referer is on this origin")
assert.equal(d(R("POST", null, null, APP + ".evil.example/")).allow, false)
assert.equal(d(R("POST", null, null, "not a url")).why, "Referer is not a URL")
assert.equal(d(R("POST", null, null)).why, "no origin information")
assert.equal(d(R("POST", null, null), { ...POLICY, noHeaders: "allow" }).allow, true)
assert.equal(d(R("POST", "", "")).allow, false) // empty strings count as absent
assert.equal(d(R("DELETE", "cross-site", EVIL)).allow, false)
assert.equal(d(R("post", "cross-site", EVIL)).allow, false) // an odd spelling is not safe
assert.equal(originOf("HTTPS://Example.com/a?b"), APP)
assert.equal(originOf(""), null)

// --- the matrix: four attacks against seven defences, for each SameSite value ---
const letters = (attr: "None" | "Lax" | "Strict") => matrix(attr).map((row) => row.map((o) => (o.through ? "X" : ".")).join(""))
assert.deepEqual(letters("None"), ["XXXX", ".X..", ".X.X", ".X..", ".X..", ".X..", ".XXX"])
assert.deepEqual(letters("Lax"), [".XXX", ".X..", ".X.X", ".X..", ".X..", ".X..", ".XXX"])
assert.deepEqual(letters("Strict"), ["..XX", "....", "...X", "....", "....", "....", "..XX"])
assert.ok(DEFENCES.length === 7 && ATTACKS.length === 4)
assert.equal(simulate("form", "cookie", "Lax").why, "the browser withheld the session cookie")
