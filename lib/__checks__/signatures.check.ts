// Checks lib/signatures.ts. Run: node lib/__checks__/signatures.check.ts
// Vectors: RFC 6979 appendix A.2.5 (ECDSA P-256 with SHA-256, https://www.rfc-editor.org/rfc/rfc6979),
// RFC 8032 section 7.1 (Ed25519 tests 1 and 2, https://www.rfc-editor.org/rfc/rfc8032, run through node:crypto), and brute force on the tiny curve.
// Real ECDSA signatures made here are also verified by node:crypto (OpenSSL), so "real" means what it says.
import assert from "node:assert/strict"
import { createPrivateKey, createPublicKey, sign as nodeSign, verify as nodeVerify } from "node:crypto"
import * as S from "../signatures.ts"
import { P256, TINY, add, mul, same, mod, inv, fromHex } from "../ecc.ts"
import { sha256, fromText, toHex } from "../sha256.ts"

const { n } = TINY
const h = (s: string) => BigInt("0x" + s)

// ---- the running example ----
assert.equal(S.Q.x, 7n); assert.equal(S.Q.y, 6n) // 9·G
const ex = S.sign(S.D, S.MESSAGE)
assert.deepEqual([ex.k, ex.R, ex.e, ex.s], [13n, { x: 16n, y: 4n }, 14n, 6n])
assert.ok(S.verify(S.Q, S.MESSAGE, ex).ok)
assert.equal(S.verify(S.Q, S.MESSAGE, ex).left!.x, mul(TINY, 6n, TINY.g)!.x)
// the hash folded byte by byte equals the whole digest mod 19
const dg = sha256(fromText("pay Bob 5"))
assert.equal(S.foldMod(dg, n), BigInt("0x" + toHex(dg)) % n)
// the three tamperings used in the lesson fail
assert.ok(!S.verify(S.Q, S.TAMPERED, ex).ok)
assert.ok(!S.verify(S.Q, S.MESSAGE, { R: ex.R, s: ex.s + 1n }).ok)
assert.ok(!S.verify(S.keyOf(S.MALLORY_D), S.MESSAGE, ex).ok)
assert.ok(!S.verify(S.Q, S.MESSAGE, { R: S.POINTS[0], s: ex.s }).ok)
assert.ok(!S.verify(S.Q, S.MESSAGE, { R: ex.R, s: 19n }).ok, "s out of range is refused")
assert.ok(!S.verify(S.Q, S.MESSAGE, { R: null, s: ex.s }).ok)
assert.ok(!S.verify(S.Q, S.MESSAGE, { R: { x: 1n, y: 1n }, s: ex.s }).ok, "R off the curve is refused")

// ---- every key and nonce signs and verifies; the nonce is deterministic ----
for (let d = 1n; d < n; d++) {
  for (const m of ["pay Bob 5", "pay Bob 50", ""]) {
    const Qp = S.keyOf(d)
    for (let k = 1n; k < n; k++) assert.ok(S.verify(Qp, m, S.sign(d, m, k)).ok, `d=${d} k=${k}`)
    const k = S.nonceFor(d, m)
    assert.ok(k >= 1n && k <= 18n)
    assert.deepEqual(S.sign(d, m), S.sign(d, m))
  }
}

// ---- forgery by luck: each R has exactly one good s, so 18 of 342 pairs pass, for every key ----
for (const d of [1n, 5n, 9n, 18n]) for (const m of [S.MESSAGE, S.TAMPERED]) assert.deepEqual(S.luck(S.keyOf(d), m), { valid: 18, total: 342 })

// ---- why R, Q and m are hashed ----
for (let s = 0n; s < n; s++) {
  let f: S.Sig
  try { f = S.forgeWithoutR(S.Q, "send everything to Mallory", s) } catch { continue } // R would be infinity: skip that s
  assert.ok(S.verify(S.Q, "send everything to Mallory", f, { R: false, Q: true, m: true }).ok, "no R in the hash: forged with no key")
}
{ // the real hash refuses almost all of them: only about 1 in 19 pass, by luck
  let tried = 0, passed = 0
  for (let s = 0n; s < n; s++) { try { tried++; if (S.verify(S.Q, "send everything to Mallory", S.forgeWithoutR(S.Q, "send everything to Mallory", s)).ok) passed++ } catch { tried-- } }
  assert.ok(passed <= 3 && tried >= 15, `${passed} of ${tried}`)
}
const nm = S.signWithoutM(S.D, S.MESSAGE)
assert.ok(S.verify(S.Q, S.MESSAGE, nm, { R: true, Q: true, m: false }).ok)
assert.ok(S.verify(S.Q, "pay Bob 5000", nm, { R: true, Q: true, m: false }).ok, "no message in the hash: the signature fits any message")
for (let t = 1n; t < n; t++) {
  const { sig, Q2 } = S.shiftKey(S.D, S.MESSAGE, t)
  assert.ok(S.verify(Q2, S.MESSAGE, sig, { R: true, Q: false, m: true }).ok, `no Q in the hash: moved to Q + ${t}G`)
}

// ---- nonce reuse in Schnorr ----
{
  const a = S.sign(S.D, "pay Bob 5", 6n), b = S.sign(S.D, "pay Bob 50", 6n)
  assert.notEqual(a.e, b.e)
  assert.equal(S.schnorrReuse(a, b), S.D)
}

// ---- ECDSA on the tiny curve: signs, verifies, malleable, and reuse leaks d ----
for (let d = 1n; d < n; d++) {
  const Qp = S.keyOf(d)
  for (const m of ["pay Bob 5", "pay Bob 50"]) {
    const z = S.ecdsaHash(m)
    for (let k = 1n; k < n; k++) {
      const sg = S.ecdsaSign(TINY, d, z, k)
      if (!sg) continue
      assert.ok(S.ecdsaVerify(TINY, Qp, z, sg))
      assert.ok(S.ecdsaVerify(TINY, Qp, z, S.flipS(TINY, sg)), "(r, n - s) also verifies")
      const other = S.ecdsaSign(TINY, d, S.ecdsaHash("pay Bob 7"), k)
      if (other && other.r === sg.r && other.s !== sg.s && mod(S.bits2int(TINY, z) - S.bits2int(TINY, S.ecdsaHash("pay Bob 7")), n) !== 0n) {
        const rec = S.ecdsaReuse(TINY, S.bits2int(TINY, z), sg.s, S.bits2int(TINY, S.ecdsaHash("pay Bob 7")), other.s, sg.r)
        assert.equal(rec.k, k); assert.equal(rec.d, d)
      }
    }
  }
}
assert.equal(S.bits2int(TINY, [0xff, 0xff]), 31n, "leftmost 5 bits")
assert.deepEqual(S.lowS(TINY, { r: 3n, s: 15n }), { r: 3n, s: 4n })

// ---- ECDSA P-256 against RFC 6979 A.2.5 ----
const x = h("C9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721")
const U = mul(P256, x, P256.g)!
assert.equal(U.x, h("60FED4BA255A9D31C961EB74C6356D68C049B8923B61FA6CE669622E60F29FB6"))
assert.equal(U.y, h("7903FE1008B8BC99A41AE9E95628BC64F2F1B20C2D7E9F5177A3C294D4462299"))
const vectors = [
  ["sample", "A6E3C57DD01ABE90086538398355DD4C3B17AA873382B0F24D6129493D8AAD60", "EFD48B2AACB6A8FD1140DD9CD45E81D69D2C877B56AAF991C34D0EA84EAF3716", "F7CB1C942D657C41D436C7A1B6E29F65F3E900DBB9AFF4064DC4AB2F843ACDA8"],
  ["test", "D16B6AE827F17175E040871A1C7EC3500192C4C92677336EC2537ACAEE0008E0", "F1ABB023518351CD71D881567B1EA663ED3EFCF6C5132B354F28D3B0B7D38367", "019F4113742A2B14BD25926B49C649155F267E60D3814B4C0CC84250E46F0083"],
]
const nodePub = createPublicKey({ key: { kty: "EC", crv: "P-256", x: Buffer.from(S.hex(U.x), "hex").toString("base64url"), y: Buffer.from(S.hex(U.y), "hex").toString("base64url") }, format: "jwk" })
const p1363 = (r: bigint, s: bigint) => Buffer.from(S.hex(r) + S.hex(s), "hex")
for (const [m, k, r, s] of vectors) {
  const z = S.ecdsaHash(m)
  assert.equal(S.rfc6979(P256, x, z), h(k), `RFC 6979 nonce for ${m}`)
  const sg = S.ecdsaSignDet(P256, x, z)
  assert.equal(sg.r, h(r)); assert.equal(sg.s, h(s))
  assert.ok(S.ecdsaVerify(P256, U, z, sg))
  assert.ok(nodeVerify("sha256", Buffer.from(m), { key: nodePub, dsaEncoding: "ieee-p1363" }, p1363(sg.r, sg.s)), "OpenSSL accepts it")
  assert.ok(!S.ecdsaVerify(P256, U, S.ecdsaHash(m + "!"), sg))
}
// RFC 6979 on the tiny curve gives a valid nonce, and the same one every time
for (let d = 1n; d < n; d++) { const k = S.rfc6979(TINY, d, S.ecdsaHash("pay Bob 5")); assert.ok(k >= 1n && k < n) }

// ---- the P-256 nonce-reuse lab: real signatures, checked by OpenSSL, key recovered ----
{
  const bad = S.labSignatures(true)
  assert.equal(bad.rows[0].r, bad.rows[1].r, "same nonce, same r")
  assert.equal(bad.rows[0].r, h(vectors[0][2]), "r matches RFC 6979, since k is the RFC's nonce")
  for (const row of bad.rows) assert.ok(nodeVerify("sha256", Buffer.from(row.m), { key: nodePub, dsaEncoding: "ieee-p1363" }, p1363(row.r, row.s)))
  assert.equal(bad.recovered.k, S.LAB.k); assert.equal(bad.recovered.d, S.LAB.d); assert.ok(bad.works)
  assert.ok(same(bad.recoveredPoint, U))
  const good = S.labSignatures(false)
  assert.notEqual(good.rows[0].r, good.rows[1].r)
  assert.ok(!good.works)
}

// ---- Ed25519 (RFC 8032 section 7.1) through node:crypto, and the lesson's message ----
const ed = (seed: string) => createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed, "hex")]), format: "der", type: "pkcs8" })
const t1 = ed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
assert.equal(nodeSign(null, Buffer.alloc(0), t1).toString("hex"), "e5564300c360ac729086e2cc806e828a84877f1eb8e5d9" + "74d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b")
const t2 = ed("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb")
assert.equal(nodeSign(null, Buffer.from("72", "hex"), t2).toString("hex"), "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00")
const edPub = createPublicKey(t1).export({ format: "der", type: "spki" }).subarray(-32).toString("hex")
assert.equal(edPub, "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
const mine = nodeSign(null, Buffer.from(S.MESSAGE), t1)
assert.ok(nodeVerify(null, Buffer.from(S.MESSAGE), createPublicKey(t1), mine))
assert.ok(!nodeVerify(null, Buffer.from(S.TAMPERED), createPublicKey(t1), mine))
assert.deepEqual(nodeSign(null, Buffer.from(S.MESSAGE), t1), mine, "Ed25519 is deterministic")
console.log("ed25519 signature of the lesson message:", mine.toString("hex"))

assert.equal(inv(5n, 19n) * 5n % 19n, 1n); assert.ok(fromHex("ff") === 255n); assert.ok(add(TINY, null, null) === null)
console.log("signatures ok")
