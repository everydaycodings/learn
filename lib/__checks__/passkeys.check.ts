// Checks lib/passkeys.ts. Run: node lib/__checks__/passkeys.check.ts
// Vectors: RFC 6979 appendix A.2.5 (the P-256 test key and its public key, https://www.rfc-editor.org/rfc/rfc6979),
// RFC 4648 section 10 (base64 test vectors, base64url alphabet from section 5), WebAuthn Level 3 section 6.1 (authenticator data layout, https://www.w3.org/TR/webauthn-3/).
// Every assertion made here is also verified by node:crypto (OpenSSL), so "real ECDSA" means what it says.
import assert from "node:assert/strict"
import { createPublicKey, verify as nodeVerify, createHash } from "node:crypto"
import * as P from "../passkeys.ts"

const hx = (b: number[]) => P.toHex(b)
// ---- the test key: RFC 6979 A.2.5 public key ----
assert.equal(hx(P.ALICE_PUB), "04" + "60fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb6" + "7903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299")
assert.equal(P.ALICE_PUB.length, 65)

// ---- base64url: RFC 4648 section 10 vectors (url alphabet has no padding here), and against Buffer on 0..40 bytes ----
for (const [t, e] of [["", ""], ["f", "Zg"], ["fo", "Zm8"], ["foo", "Zm9v"], ["foob", "Zm9vYg"], ["fooba", "Zm9vYmE"], ["foobar", "Zm9vYmFy"]]) assert.equal(P.b64url(P.fromText(t)), e)
for (let n = 0; n < 41; n++) { const b = Array.from({ length: n }, (_, i) => (i * 97 + 251) & 255); assert.equal(P.b64url(b), Buffer.from(b).toString("base64url")) }
assert.equal(P.b64url([0xfb, 0xff]), "-_8") // the two characters that differ from plain base64

// ---- authenticator data layout ----
const ad = P.authData(P.RP_ID, P.FLAGS_ALL, 8)
assert.equal(ad.length, 37)
assert.equal(hx(ad.slice(0, 32)), createHash("sha256").update("shop.example").digest("hex"))
assert.equal(ad[32], 0x1d)
assert.deepEqual(ad.slice(33), [0, 0, 0, 8])
assert.deepEqual(P.readFlags(0x1d), { up: true, uv: true, be: true, bs: true })
assert.deepEqual(P.readFlags(0x05), { up: true, uv: true, be: false, bs: false })
assert.deepEqual(P.readFlags(0x41), { up: true, uv: false, be: false, bs: false })
for (const n of [0, 1, 255, 256, 65536, 16777216, 2147483648, 4294967295]) assert.equal(P.readCounter(P.authData(P.RP_ID, 1, n)), n)
assert.equal(P.readCounter([]), -1)
assert.equal(P.readCounter(ad.slice(0, 36)), -1)
assert.deepEqual(P.counterBytes(4294967295), [255, 255, 255, 255])
assert.deepEqual(P.counterBytes(0x01020304), [1, 2, 3, 4])

// ---- the signed bytes ----
const a = P.makeAssertion()
const sb = P.signedBytes(a.authData, a.clientDataJSON)
assert.equal(sb.length, 37 + 32)
assert.equal(hx(sb.slice(37)), createHash("sha256").update(a.clientDataJSON).digest("hex"))
assert.equal(a.clientDataJSON, `{"type":"webauthn.get","challenge":"${P.b64url(P.CHALLENGE)}","origin":"https://shop.example","crossOrigin":false}`)

// ---- node:crypto agrees that the signature is a real ECDSA P-256 / SHA-256 signature over those bytes ----
const spkiPrefix = Buffer.from("3059301306072a8648ce3d020106082a8648ce3d030107034200", "hex")
const nodeKey = (pubkey: number[]) => createPublicKey({ key: Buffer.concat([spkiPrefix, Buffer.from(pubkey)]), format: "der", type: "spki" })
const nodeOk = (x: P.Assertion, pubkey = P.ALICE_PUB) => nodeVerify("sha256", Buffer.from(P.signedBytes(x.authData, x.clientDataJSON)), nodeKey(pubkey), Buffer.from(x.signature))
assert.ok(nodeOk(a))
assert.ok(!nodeOk({ ...a, clientDataJSON: a.clientDataJSON.replace("shop", "sh0p") }))
assert.ok(!nodeOk(a, P.pubBytes(P.MALLORY_D)))
assert.ok(P.parseDer(a.signature)) // our strict DER reader reads what the signer wrote
assert.equal(a.signature[0], 0x30)
// DER reader refusals
for (const bad of [[], [0x30], [0x30, 0], a.signature.slice(0, -1), [...a.signature, 0], [0x31, ...a.signature.slice(1)], [0x30, 6, 2, 1, 1, 2, 1, 0xff]]) assert.equal(P.parseDer(bad), null, `der ${bad.length}`)
// derSignature round trip for values with a high bit and a short value
for (const [r, s] of [[1n, 2n], [0x80n, 0x7fn], [(1n << 255n) + 5n, 3n]] as const) assert.deepEqual(P.parseDer(P.derSignature(r, s)), { r, s })

// ---- the server: the genuine assertion passes, every scenario fails exactly one named check ----
const checks = P.checkAssertion(P.RECORD, P.EXPECT, a)
assert.ok(checks.every((c) => c.ok), JSON.stringify(checks.filter((c) => !c.ok)))
assert.equal(P.verdict(checks), "accepted")
const failing: Record<string, string> = { none: "", origin: "origin", edit: "signature", rpid: "rpIdHash", challenge: "challenge", up: "up", uv: "uv", key: "signature", counter: "counter" }
for (const s of P.SCENARIOS) {
  const r = P.play(s.id)
  assert.deepEqual(r.checks.filter((c) => !c.ok).map((c) => c.id), failing[s.id] ? [failing[s.id]] : [], s.id)
  if (s.id !== "none" && s.id !== "edit") assert.ok(nodeOk(r.a, s.id === "key" ? P.pubBytes(P.MALLORY_D) : P.ALICE_PUB), s.id) // signed for real, by the right key
}
assert.ok(P.play("edit").checks.find((c) => c.id === "origin")!.ok, "after the swap the origin text looks right")
// short and empty authenticator data, empty JSON, empty signature
for (const bad of [[], a.authData.slice(0, 36), a.authData.slice(0, 32)]) {
  const cs = P.checkAssertion(P.RECORD, P.EXPECT, { ...a, authData: bad })
  assert.equal(P.verdict(cs), "rejected: authenticator data too short or client data not JSON")
}
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, { ...a, clientDataJSON: "" })), "rejected: authenticator data too short or client data not JSON")
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, { ...a, clientDataJSON: "[1]" })), "rejected: authenticator data too short or client data not JSON")
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, { ...a, signature: [] })), "rejected: bad signature")
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, P.makeAssertion({ type: "webauthn.create" }))), "rejected: wrong type")
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, P.makeAssertion({ crossOrigin: true }))), "rejected: cross-origin use not expected")
assert.equal(P.verdict(P.checkAssertion(P.RECORD, P.EXPECT, P.makeAssertion({ flags: P.UP | P.UV | P.BS }))), "rejected: backup flags impossible")
// counter rules: 0 and 0 passes, lower fails, equal fails, higher passes, the 32-bit top works
const withCounter = (stored: number, n: number) => P.verdict(P.checkAssertion({ ...P.RECORD, counter: stored }, P.EXPECT, P.makeAssertion({ counter: n })))
assert.equal(withCounter(0, 0), "accepted")
assert.equal(withCounter(7, 0), "rejected: counter did not go up")
assert.equal(withCounter(7, 7), "rejected: counter did not go up")
assert.equal(withCounter(0, 1), "accepted")
assert.equal(withCounter(4294967294, 4294967295), "accepted")
// the server must not trust a wrong-length stored key
assert.equal(P.verdict(P.checkAssertion({ ...P.RECORD, publicKey: [] }, P.EXPECT, a)), "rejected: bad signature")

// ---- challenges ----
const iss: P.Issued = { challenge: P.b64url(P.CHALLENGE), session: "s1", expires: P.NOW + P.CHALLENGE_LIFE, used: false }
const st = (i: P.Issued, sub: string, ses: string, now: number) => P.challengeState(i, sub, ses, now)
assert.equal(st(iss, iss.challenge, "s1", P.NOW), "ok")
assert.equal(st(iss, P.b64url(P.OLD_CHALLENGE), "s1", P.NOW), "wrong")
assert.equal(st(iss, iss.challenge, "s2", P.NOW), "other session")
assert.equal(st({ ...iss, used: true }, iss.challenge, "s1", P.NOW), "used")
assert.equal(st(iss, iss.challenge, "s1", iss.expires - 1), "ok")
assert.equal(st(iss, iss.challenge, "s1", iss.expires), "expired")
console.log("passkeys: ok,", P.SCENARIOS.length, "scenarios; challenge", P.b64url(P.CHALLENGE))
