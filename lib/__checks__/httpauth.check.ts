// Checks lib/httpauth.ts against published vectors. Run with: node lib/__checks__/httpauth.check.ts
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import * as h from "../httpauth.ts"
import { fromText, toHex } from "../hmac.ts"

// RFC 1321 appendix A.5: the MD5 test suite, and a long input against node's own MD5.
for (const [t, d] of [["", "d41d8cd98f00b204e9800998ecf8427e"], ["a", "0cc175b9c0f1b6a831c399e269772661"], ["abc", "900150983cd24fb0d6963f7d28e17f72"], ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"], ["abcdefghijklmnopqrstuvwxyz", "c3fcd3d76192e4007dfb496cca67e13b"], ["12345678901234567890123456789012345678901234567890123456789012345678901234567890", "57edf4a22be3c955ac49da2e2107b67a"]])
  assert.equal(toHex(h.md5(fromText(t))), d)
for (const n of [55, 56, 63, 64, 65, 200]) assert.equal(toHex(h.md5(fromText("x".repeat(n)))), createHash("md5").update("x".repeat(n)).digest("hex"))

// RFC 7616 section 3.9.1: Mufasa, "Circle of Life", GET /dir/index.html, realm http-auth@example.org, nc=00000001, qop=auth.
const mu = { user: "Mufasa", realm: "http-auth@example.org", password: "Circle of Life", uri: "/dir/index.html", nonce: "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", cnonce: "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ", nc: 1 }
assert.equal(h.digestFields("MD5", mu).response, "8ca523f5e9506fed4657c9700eebdbec")
assert.equal(h.digestFields("SHA-256", mu).response, "753927fa0e85d155564e2e272a28d1802ca10daf4496794697cf8db5856cb6c1")
// userhash is H(username:realm) (RFC 7616). The RFC's own SHA-512-256 example (section 3.9.2) does not reproduce from that text, so it is not used here.
assert.equal(h.userHash("SHA-256", "alice", h.SITE), createHash("sha256").update("alice:example.com").digest("hex"))
assert.equal(h.ncText(1), "00000001"); assert.equal(h.ncText(255), "000000ff")

// RFC 9110 section 11.6.1: one header with two challenges, a quoted escape and an extra token parameter.
assert.deepEqual(h.parseChallenges('Basic realm="simple", Newauth realm="apps", type=1, title="Login to \\"apps\\""'), [
  { scheme: "Basic", params: { realm: "simple" }, token68: null },
  { scheme: "Newauth", params: { realm: "apps", type: "1", title: 'Login to "apps"' }, token68: null },
])
// RFC 7616 section 3.9.1: two challenges for the same scheme (SHA-256 first, MD5 second), written as one value.
const two = h.parseChallenges('Digest realm="http-auth@example.org", qop="auth, auth-int", algorithm=SHA-256, nonce="n1", opaque="o1", Digest realm="http-auth@example.org", qop="auth, auth-int", algorithm=MD5, nonce="n1", opaque="o1"')!
assert.equal(two.length, 2); assert.equal(two[0].params.algorithm, "SHA-256"); assert.equal(two[1].params.algorithm, "MD5"); assert.equal(two[0].params.qop, "auth, auth-int")
// RFC 7617 section 2.1: the charset example. A comma inside a quoted realm stays inside it.
assert.deepEqual(h.parseChallenges('Basic realm="foo", charset="UTF-8"'), [{ scheme: "Basic", params: { realm: "foo", charset: "UTF-8" }, token68: null }])
const mixed = h.parseChallenges('Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8"')!
assert.equal(mixed.length, 2); assert.equal(mixed[1].params.realm, "example.com, staff")
assert.deepEqual(h.parseChallenges("Negotiate YII="), [{ scheme: "Negotiate", params: {}, token68: "YII=" }]) // token68 form (RFC 9110 section 11.2)
assert.deepEqual(h.parseChallenges('Bearer'), [{ scheme: "Bearer", params: {}, token68: null }])
assert.deepEqual(h.parseChallenges('Basic REALM = "x"'), [{ scheme: "Basic", params: { realm: "x" }, token68: null }]) // names are case-insensitive, BWS around =
for (const bad of ['Basic realm="open', 'realm="x"', 'Basic realm="a", realm="b"', ""]) assert.equal(bad === "" ? h.parseChallenges(bad)!.length : h.parseChallenges(bad), bad === "" ? 0 : null)
assert.equal(h.unquote('"a\\"b\\\\c"'), 'a"b\\c'); assert.equal(h.unquote("plain"), "plain")
assert.equal(h.quote('a"b'), '"a\\"b"')
// What the server sends, written and read back.
assert.equal(h.basicChallenge(), 'Basic realm="example.com", charset="UTF-8"')
assert.deepEqual(h.parseChallenges(h.DIGEST_CHALLENGE), [{ scheme: "Digest", params: { realm: "example.com", qop: "auth", algorithm: "SHA-256", nonce: h.NONCE }, token68: null }])

// The first exchange (figure).
assert.equal(h.exchange("nothing", "/reports").status, "401 Unauthorized")
assert.equal(h.exchange("wrong", "/reports").status, "401 Unauthorized")
assert.equal(h.exchange("right", "/reports").status, "200 OK")
assert.equal(h.exchange("right", "/admin").status, "403 Forbidden")
assert.equal(h.exchange("right", "/reports").request[2], "Authorization: Basic YWxpY2U6bGFudGVybi01ZTdi")

// Digest server: right, replay, next count, wrong password, unknown nonce, unknown user, counts not burnable by a stranger.
const a = "SHA-256" as const
const H1 = h.ha1(a, "alice", h.SITE, h.PASSWORD)
const srv = h.makeDigestServer(a, { alice: H1 })
srv.challenge(h.NONCE)
const f1 = h.digestFields(a, {})
assert.equal(srv.check(f1), "200 OK")
assert.equal(srv.check(f1), "401 replay")
assert.equal(srv.check(h.digestFields(a, { nc: 2 })), "200 OK")
assert.equal(srv.check(h.digestFields(a, { nc: 3, password: "guess" })), "401 bad response")
assert.equal(srv.check(h.digestFields(a, { nc: 3 })), "200 OK") // the wrong try did not use up count 3
assert.equal(srv.check(h.digestFields(a, { nonce: "n-never-issued" })), "401 stale nonce")
assert.equal(srv.check(h.digestFields(a, { nc: 4, user: "mallory" })), "401 unknown user")
const burn = { ...h.digestFields(a, { nc: 4 }), nc: "ffffffff", response: "0".repeat(64) } // a stranger sends a huge nc with a junk response
assert.equal(srv.check(burn), "401 bad response")
assert.equal(srv.check(h.digestFields(a, { nc: 4 })), "200 OK") // alice is not locked out
// An all-zero nc or one that is not 8 hex digits is refused.
assert.equal(srv.check({ ...h.digestFields(a, { nc: 9 }), nc: "00000000" }), "401 bad response")
assert.equal(srv.check({ ...h.digestFields(a, { nc: 9 }), nc: "9" }), "401 bad response")
// A different realm gives a different HA1 for the same password (why realm is in the hash).
assert.notEqual(h.ha1(a, "alice", "example.com", h.PASSWORD), h.ha1(a, "alice", "other.example", h.PASSWORD))
// The Authorization line is readable by the same parser and the response rides in it.
const line = h.digestAuthorization(f1)
assert.ok(line.includes("nc=00000001,") && line.includes("qop=auth,") && line.includes(`response="${f1.response}"`))
const back = h.parseChallenges(line)![0]
assert.equal(back.params.response, f1.response); assert.equal(back.params.nc, "00000001")
// Offline guessing from one copied request: a weak password falls, the running one is not on the list.
const weak = h.digestFields(a, { password: "sunshine1" })
assert.equal(h.guessFromCopy(a, weak, h.WORDLIST), "sunshine1")
assert.equal(h.guessFromCopy(a, f1, h.WORDLIST), null)

// Bearer (RFC 6750 section 3 and 3.1).
const R = (hd: string | null, q: string | null, need = "read", o = {}) => h.bearerReply(hd, q, need, o)
assert.deepEqual([R(null, null).status, R(null, null).www], [401, 'Bearer realm="example.com"']) // no credentials: no error code
assert.deepEqual([R("Bearer t-nope", null).status, R("Bearer t-nope", null).www], [401, 'Bearer realm="example.com", error="invalid_token"'])
assert.equal(R("Bearer t-31d0", null).www, 'Bearer realm="example.com", error="invalid_token", error_description="The access token expired"') // RFC 6750 section 3 example, with our realm
assert.deepEqual([R("Bearer t-9c1e", null, "write").status, R("Bearer t-9c1e", null, "write").www], [403, 'Bearer realm="example.com", error="insufficient_scope", scope="write"'])
assert.deepEqual([R("Bearer t-9c1e", null).status, R("Bearer t-9c1e", null).www], [200, null])
assert.equal(R("bearer t-9c1e", null).status, 200) // the scheme name is case-insensitive
assert.equal(R("Basic YWxpY2U6", null).status, 401)
assert.equal(R(null, "t-9c1e").status, 400) // a token in the URL is refused
assert.equal(R(null, "t-9c1e", "read", { acceptQuery: true }).status, 200) // what a server that still accepts it would do
assert.equal(R("Bearer t-9c1e", "t-9c1e").status, 400) // two methods in one request (RFC 6750 section 3.1, invalid_request)
// The RFC 6750 challenge examples are readable by our parser.
assert.deepEqual(h.parseChallenges('Bearer realm="example", error="invalid_token", error_description="The access token expired"')![0].params, { realm: "example", error: "invalid_token", error_description: "The access token expired" })

// The lab: every cell, run for real.
const cell = (s: h.Scheme, m: h.Move) => h.lab(s, m).won
assert.deepEqual(h.SCHEMES.map((s) => h.MOVES.map((m) => cell(s.id, m.id))), [
  [true, false, false], // Basic, plain HTTP: the copy works; the stored slow hash is not the password; the log has no header
  [false, false, false], // Basic over TLS
  [false, true, false], // Digest: the copy is refused, the stored HA1 logs in
  [false, false, false], // Bearer in the header over TLS
  [false, false, true], // Bearer in the URL: the log holds the token
])
assert.ok(h.lab("basicHttp", "copy").why.includes("alice:lantern-5e7b"))
console.log("httpauth ok")
// Values the listings print (digest.* and basic-auth.*), so the page and the listings agree.
{
  const out = h.digestFields("SHA-256", {})
  assert.equal(h.ha1("SHA-256", "alice", "example.com", h.PASSWORD), "e08fbc1751f0f04d1f9d05d3a3fee9f35f6beace9be89aacd89cdf6c6e478074")
  assert.equal(out.response, "55b0438db9a332f27cb29bf76e332cbfb7dcad188608551db75adcc0da7b1d38")
  assert.equal(h.userHash("SHA-256", "alice", "example.com"), "182821e63518db2dd774c82f8142291d0376025311d4a5988d61e5a5dfafbbde")
  const cs = h.parseChallenges(h.OFFER)!
  assert.deepEqual(cs.map((c) => c.scheme), ["Bearer", "Basic"]); assert.equal(cs[1].params.realm, "example.com, staff")
  console.log("listing values ok")
}
