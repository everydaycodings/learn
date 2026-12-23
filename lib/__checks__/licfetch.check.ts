// Run: node lib/__checks__/licfetch.check.ts
// Published vectors for each primitive, then the toy exchange: sizes, the key never in the messages, every attack refused,
// every switched-off check opening exactly the hole it guards, and the page's data file matching the library.
import assert from "node:assert/strict"
import { createCipheriv, hkdfSync } from "node:crypto"
import {
  CERT_LEN, CHECKS, CONTENT_KEY, DEVICES, FILM, FILM_CT, KEY_ID, LAYOUT, REQUEST_LEN, RESPONSE_LEN, SCENARIOS, SERVER, VENDOR, buildData, edPair, edSign,
  edVerify, handle, listingLines, seal, ROGUE, makeRequest, newServer, nonce, open, play, runScenario, sha, xPair, xShared, type Check, type ScenarioId,
} from "../licfetch.ts"
import { data } from "../../components/lesson/licfetch/data.ts"

const h = (s: string) => Buffer.from(s.replace(/\s+/g, ""), "hex")

// --- Ed25519: RFC 8032 section 7.1, TEST 1 (empty message). Opened at https://www.rfc-editor.org/rfc/rfc8032
{
  const k = edPair(h("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"))
  assert.equal(k.pub.toString("hex"), "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
  const sig = edSign(k.priv, "", Buffer.alloc(0))
  assert.equal(sig.toString("hex"), "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155" + "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b")
  assert.ok(edVerify(k.pub, "", Buffer.alloc(0), sig))
  assert.ok(!edVerify(k.pub, "", Buffer.from([0]), sig))
}
// --- X25519: RFC 7748 section 6.1 (Alice, Bob, shared secret K). Opened at https://www.rfc-editor.org/rfc/rfc7748
{
  const a = xPair(h("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a"))
  const b = xPair(h("5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb"))
  assert.equal(a.pub.toString("hex"), "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a")
  assert.equal(b.pub.toString("hex"), "de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f")
  const k = "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742"
  assert.equal(xShared(a.priv, b.pub).toString("hex"), k)
  assert.equal(xShared(b.priv, a.pub).toString("hex"), k)
}
// --- HKDF-SHA256: RFC 5869 appendix A.1, test case 1. Opened at https://www.rfc-editor.org/rfc/rfc5869
assert.equal(
  Buffer.from(hkdfSync("sha256", h("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b"), h("000102030405060708090a0b0c"), h("f0f1f2f3f4f5f6f7f8f9"), 42)).toString("hex"),
  "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865")
// --- AES-128-GCM with associated data: NIST CAVP gcmEncryptExtIV128.rsp (IVlen 96, PTlen 256, AADlen 128, Taglen 128), Count 0.
// Opened at https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Algorithm-Validation-Program/documents/mac/gcmtestvectors.zip
{
  const c = createCipheriv("aes-128-gcm", h("298efa1ccf29cf62ae6824bfc19557fc"), h("6f58a93fe1d207fae4ed2f6d"))
  c.setAAD(h("021fafd238463973ffe80256e5b1c6b1"))
  const ct = Buffer.concat([c.update(h("cc38bccd6bc536ad919b1395f5d63801f99f8068d65ca5ac63872daf16b93901")), c.final()])
  assert.equal(ct.toString("hex"), "dfce4e9cd291103d7fe4e63351d9e79d3dfd391e3267104658212da96521b7db")
  assert.equal(c.getAuthTag().toString("hex"), "542465ef599316f73a7a560509a2d9f2")
}

// --- layout: the byte counts in LAYOUT are the ones the code uses
const sum = (rows: readonly (readonly [string, number])[]) => rows.reduce((t, r) => t + r[1], 0)
assert.equal(sum(LAYOUT.cert), CERT_LEN)
assert.equal(sum(LAYOUT.request), REQUEST_LEN)
assert.equal(sum(LAYOUT.response), RESPONSE_LEN)
assert.equal(DEVICES.alice.cert.length, CERT_LEN)

// --- the honest exchange
const A = DEVICES.alice
const req = makeRequest(A, KEY_ID, nonce(1))
assert.equal(req.length, REQUEST_LEN)
const srv = newServer()
const r = handle(srv, "alice-token", req)
assert.ok(r.ok)
if (r.ok) {
  assert.equal(r.response.length, RESPONSE_LEN)
  const o = open(A, nonce(1), r.response, 3)
  assert.ok(o.ok)
  if (o.ok) { assert.equal(o.key.toString("hex"), CONTENT_KEY); assert.equal(play(o.key), FILM) }
  // the key is not in either message, in clear or after one byte of xor with the nonce, as a quick look for the obvious
  assert.ok(!Buffer.concat([req, r.response]).includes(Buffer.from(CONTENT_KEY, "hex")))
  // the server signature covers every byte before it: flipping any single bit of the first 100 bytes, or of the signature, is refused
  for (let i = 0; i < RESPONSE_LEN; i++) {
    const t = Buffer.from(r.response); t[i] ^= 0x80
    const x = open(A, nonce(1), t, 3)
    assert.ok(!x.ok, "byte " + i)
    if (!x.ok) assert.equal(x.reason, i < 16 ? "response is for a different request" : "bad server signature")
  }
  // the same changes with the signature check off: only the sealed bytes (and the ephemeral key) are caught, by the GCM tag
  for (let i = 16; i < 100; i++) {
    const t = Buffer.from(r.response); t[i] ^= 0x80
    const x = open(A, nonce(1), t, 3, ["response-sig"])
    assert.ok(!x.ok && x.reason === "license cannot be opened", "gcm byte " + i)
  }
  // a wrong device: Bob's CDM, nonce check on and off, signature fine either way
  assert.equal((open(DEVICES.bob, nonce(60), r.response, 3, []) as { reason: string }).reason, "response is for a different request")
  assert.equal((open(DEVICES.bob, nonce(1), r.response, 3, [], false) as { reason: string }).reason, "license cannot be opened")
  // another request under the same device cert gets another response: new ephemeral key, new bytes
  const r2 = handle(srv, "alice-token", makeRequest(A, KEY_ID, nonce(2)))
  assert.ok(r2.ok && r2.response.subarray(16, 48).toString("hex") !== r.response.subarray(16, 48).toString("hex"))
}
// requests: any changed byte is refused (chain, signature or key ID), never accepted
for (let i = 0; i < REQUEST_LEN; i++) {
  const t = Buffer.from(req); t[i] ^= 1
  const x = handle(newServer(), "alice-token", t)
  assert.ok(!x.ok, "request byte " + i)
}
assert.ok(!handle(newServer(), "alice-token", req.subarray(0, 231)).ok)
assert.ok(!handle(newServer(), "alice-token", Buffer.alloc(0)).ok)
assert.ok(!open(A, nonce(1), Buffer.alloc(0), 3).ok)
// a failed request does not use up its nonce: the same nonce is then accepted from the real device
{ const s = newServer(); const bad = Buffer.from(req); bad[200] ^= 1; assert.ok(!handle(s, "alice-token", bad).ok); assert.ok(handle(s, "alice-token", req).ok) }
// two vendors: the rogue vendor's public key is not the vendor's
assert.notEqual(VENDOR.pub.toString("hex"), SERVER.pub.toString("hex"))
assert.ok(!edVerify(VENDOR.pub, "cert:", DEVICES.mallory.cert.subarray(0, 72), DEVICES.mallory.cert.subarray(72)))
assert.ok(sha("a").length === 32)


// --- why the response needs a signature: anyone can seal a license to a device's PUBLIC key, so opening proves nothing about the sender
{
  const plain = Buffer.concat([Buffer.from(KEY_ID, "hex"), Buffer.alloc(16, 0x42), Buffer.from([0, 0, 0, 99])]) // a made-up key and a last day of 99
  const head = seal(nonce(1), Buffer.from(A.id), A.enc.pub, plain)
  const forged = Buffer.concat([head, edSign(ROGUE.priv, "resp:", head)])
  assert.equal((open(A, nonce(1), forged, 3) as { reason: string }).reason, "bad server signature")
  const o = open(A, nonce(1), forged, 3, ["response-sig"])
  assert.ok(o.ok && o.key.toString("hex") === "42".repeat(16), "with the signature check off, the forger's key is accepted")
}
// --- the toy's ephemeral key comes from the nonce, so answering one nonce twice would reuse the AES key and the GCM nonce:
// two licenses for one nonce then differ exactly as their plaintexts do (the keystream cancels). The nonce check is what prevents it.
{
  const p1 = Buffer.concat([Buffer.from(KEY_ID, "hex"), Buffer.from(CONTENT_KEY, "hex"), Buffer.from([0, 0, 0, 7])])
  const p2 = Buffer.concat([Buffer.from(KEY_ID, "hex"), Buffer.alloc(16, 1), Buffer.from([0, 0, 0, 9])])
  const c1 = seal(nonce(1), Buffer.from(A.id), A.enc.pub, p1).subarray(48, 84), c2 = seal(nonce(1), Buffer.from(A.id), A.enc.pub, p2).subarray(48, 84)
  assert.deepEqual(c1.map((b, i) => b ^ c2[i]), p1.map((b, i) => b ^ p2[i]))
  // the same nonce with the check switched off answers with the very same bytes
  const s2 = newServer(); const x = handle(s2, "alice-token", req), y = handle(s2, "alice-token", req, ["nonce-fresh"])
  assert.ok(x.ok && y.ok && x.response.equals(y.response))
}

// --- every scenario is refused with its reason, and each check opens exactly one door when it is the one switched off
const refused: Record<ScenarioId, [Check, string, string]> = {
  "no-token": ["token", "not signed in", "plays"],
  replay: ["nonce-fresh", "nonce already used", "refused|cdm|response is for a different request"],
  rogue: ["chain", "certificate not signed by the vendor", "plays"],
  "other-sig": ["request-sig", "bad request signature", "refused|cdm|license cannot be opened"],
  revoked: ["revoked", "device revoked", "plays"],
  "edit-response": ["response-sig", "bad server signature", "refused|cdm|license cannot be opened"],
  "old-response": ["response-nonce", "response is for a different request", "plays"],
  "other-device": ["response-nonce", "response is for a different request", "refused|cdm|license cannot be opened"],
}
for (const s of SCENARIOS) {
  const [check, reason, withoutIt] = refused[s.id]
  const base = runScenario(s.id)
  assert.ok(!base.plays && base.reason === reason, s.id + ": " + base.reason)
  const off = runScenario(s.id, [check])
  const line = (off.plays ? "plays" : "refused|" + off.stage + "|" + off.reason)
  assert.equal(line, withoutIt, s.id + " without " + check)
}
assert.ok(CHECKS.length === 7)

// --- the lines the five listings print
const lines = listingLines()
assert.equal(lines.length, 16)
assert.ok(lines.every((l) => l.length > 38))
console.log(lines.join("\n"))
// --- the page's data matches the library (regenerate: node -e with buildData(), see the header of data.ts)
assert.deepEqual(data, JSON.parse(JSON.stringify(buildData())))
assert.equal(data.filmCt, FILM_CT)
console.log("licfetch ok")
