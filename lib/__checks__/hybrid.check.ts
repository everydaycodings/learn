// Checks lib/hybrid.ts: X25519 against RFC 7748 section 5.2 and node:crypto, DHKEM and the key schedule against RFC 9180 appendix A.1.1 and A.2.1
// (every value below is copied from the RFC text), OAEP's size limit against RFC 8017 and node:crypto, then each claim the lesson makes.
import assert from "node:assert/strict"
import { constants, createHmac, createPrivateKey, createPublicKey, diffieHellman, generateKeyPairSync, publicEncrypt } from "node:crypto"
import {
  ALICE_E, BOB, CHUNK_SIZE, FILE, HEADER, RFC, TOY, chunksOf, counterNonce, decap, deriveKey, dhkemDecap, dhkemEncap, encap, fromHex, fromText, hkdf,
  hpkeNonce, hpkeOpen, hpkeSeal, keySchedule, oaepMax, openChunk, openFile, packageSizes, rsaBlocksNeeded, sealChunk, sealFile, toHex, toyOpen, toySeal, validPublic, x25519, x25519Public,
} from "../hybrid.ts"
import { modPow } from "../dh.ts"

const hex = fromHex

// RFC 7748 section 5.2, first test vector, and section 6.1 (Alice and Bob)
assert.equal(toHex(x25519(hex("a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4"), hex("e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c"))), "c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552")
const a = hex("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a"), b = hex("5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb")
assert.equal(toHex(x25519Public(a)), "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a")
assert.equal(toHex(x25519(a, x25519Public(b))), "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742")
// node:crypto agrees on random keys
const pkcs8 = (sk: number[]) => createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b656e04220420", "hex"), Buffer.from(sk)]), format: "der", type: "pkcs8" })
for (let i = 0; i < 5; i++) {
  const s1 = Array.from({ length: 32 }, () => Math.floor(Math.random() * 256)), s2 = Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))
  const nodeShared = diffieHellman({ privateKey: pkcs8(s1), publicKey: createPublicKey(pkcs8(s2)) })
  assert.equal(toHex(x25519(s1, x25519Public(s2))), nodeShared.toString("hex"))
}
// the top bit of the last byte of a public value is ignored (RFC 7748 section 5), so enc has two spellings
const spelled = x25519Public(a).slice(); spelled[31] ^= 0x80
assert.equal(toHex(x25519(b, spelled)), toHex(x25519(b, x25519Public(a))))

// RFC 9180 A.1.1: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM
const info = hex(RFC.info), pt = hex(RFC.pt)
assert.equal(toHex(x25519Public(hex(RFC.skEm))), RFC.pkEm)
assert.equal(toHex(x25519Public(hex(RFC.skRm))), RFC.pkRm)
const enc1 = dhkemEncap(hex(RFC.skEm), hex(RFC.pkRm))
assert.equal(toHex(enc1.enc), RFC.pkEm)
assert.equal(toHex(enc1.sharedSecret), "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc")
assert.equal(toHex(dhkemDecap(enc1.enc, hex(RFC.skRm))), toHex(enc1.sharedSecret))
const ctx1 = keySchedule(enc1.sharedSecret, info, "gcm")
assert.equal(toHex(ctx1.ksContext), "00725611c9d98c07c03f60095cd32d400d8347d45ed67097bbad50fc56da742d07cb6cffde367bb0565ba28bb02c90744a20f5ef37f30523526106f637abb05449")
assert.equal(toHex(ctx1.secret), "12fff91991e93b48de37e7daddb52981084bd8aa64289c3788471d9a9712f397")
assert.equal(toHex(ctx1.key), "4531685d41d65f03dc48f6b8302c05b0")
assert.equal(toHex(ctx1.baseNonce), "56d890e5accaaf011cff4b7d")
assert.equal(toHex(ctx1.exporterSecret), "45ff1c2e220db587171952c0592d5f5ebe103f1561a2614e38f2ffd47e99e3f8")
const seqs1: [number, string, string, string][] = [
  [0, "436f756e742d30", "56d890e5accaaf011cff4b7d", "f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a"],
  [1, "436f756e742d31", "56d890e5accaaf011cff4b7c", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"],
  [2, "436f756e742d32", "56d890e5accaaf011cff4b7f", "498dfcabd92e8acedc281e85af1cb4e3e31c7dc394a1ca20e173cb72516491588d96a19ad4a683518973dcc180"],
  [4, "436f756e742d34", "56d890e5accaaf011cff4b79", "583bd32bc67a5994bb8ceaca813d369bca7b2a42408cddef5e22f880b631215a09fc0012bc69fccaa251c0246d"],
  [255, "436f756e742d323535", "56d890e5accaaf011cff4b82", "7175db9717964058640a3a11fb9007941a5d1757fda1a6935c805c21af32505bf106deefec4a49ac38d71c9e0a"],
  [256, "436f756e742d323536", "56d890e5accaaf011cff4a7d", "957f9800542b0b8891badb026d79cc54597cb2d225b54c00c5238c25d05c30e3fbeda97d2e0e1aba483a2df9f2"],
]
for (const [seq, aad, nonce, ct] of seqs1) {
  assert.equal(toHex(hpkeNonce(ctx1.baseNonce, seq)), nonce)
  assert.equal(toHex(hpkeSeal(ctx1, seq, hex(aad), pt)), ct)
  assert.equal(toHex(hpkeOpen(ctx1, seq, hex(aad), hex(ct))!), RFC.pt)
}

// RFC 9180 A.2.1: ... ChaCha20Poly1305
const A2 = { skEm: "f4ec9b33b792c372c1d2c2063507b684ef925b8c75a42dbcbf57d63ccd381600", pkEm: "1afa08d3dec047a643885163f1180476fa7ddb54c6a8029ea33f95796bf2ac4a", skRm: "8057991eef8f1f1af18f4a9491d16a1ce333f695d4db8e38da75975c4478e0fb", pkRm: "4310ee97d88cc1f088a5576c77ab0cf5c3ac797f3d95139c6c84b5429c59662a" }
const enc2 = dhkemEncap(hex(A2.skEm), hex(A2.pkRm))
assert.equal(toHex(enc2.enc), A2.pkEm)
assert.equal(toHex(enc2.sharedSecret), "0bbe78490412b4bbea4812666f7916932b828bba79942424abb65244930d69a7")
const ctx2 = keySchedule(enc2.sharedSecret, info, "chacha")
assert.equal(toHex(ctx2.key), "ad2744de8e17f4ebba575b3f5f5a8fa1f69c2a07f6e7500bc60ca6e3e3ec1c91")
assert.equal(toHex(ctx2.baseNonce), "5c4d98150661b848853b547f")
assert.equal(toHex(hpkeSeal(ctx2, 0, hex("436f756e742d30"), pt)), "1c5250d8034ec2b784ba2cfd69dbdb8af406cfe3ff938e131f0def8c8b60b4db21993c62ce81883d2dd1b51a28")
assert.equal(toHex(hpkeSeal(ctx2, 1, hex("436f756e742d31"), pt)), "6b53c051e4199c518de79594e1c4ab18b96f081549d45ce015be002090bb119e85285337cc95ba5f59992dc98c")

// attacks the listing prints
assert.equal(hpkeOpen(ctx1, 0, hex("436f756e742d30"), hex(seqs1[0][3].replace(/^../, "00"))), null) // changed ciphertext
assert.equal(hpkeOpen(keySchedule(enc1.sharedSecret, fromText("other info"), "gcm"), 0, hex("436f756e742d30"), hex(seqs1[0][3])), null) // wrong info
assert.throws(() => dhkemEncap(hex(RFC.skEm), new Array(32).fill(0))) // all-zero result refused
assert.ok(hpkeOpen(ctx1, 0, hex("436f756e742d30"), hex(seqs1[0][3])), "sanity")
// the second spelling of enc opens a base-mode message only if enc is left out of the context: with it, the shared secret differs
assert.notEqual(toHex(dhkemDecap(spelled.length ? (() => { const e = enc1.enc.slice(); e[31] ^= 0x80; return e })() : [], hex(RFC.skRm))), toHex(enc1.sharedSecret))

// OAEP limit: RFC 8017 7.1.1 gives k - 2hLen - 2; node refuses 191 bytes and takes 190
assert.equal(oaepMax(256, 32), 190)
{
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
  const o = { key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }
  assert.doesNotThrow(() => publicEncrypt(o, Buffer.alloc(190)))
  assert.throws(() => publicEncrypt(o, Buffer.alloc(191)))
}
assert.equal(rsaBlocksNeeded(190), 1); assert.equal(rsaBlocksNeeded(191), 2); assert.equal(rsaBlocksNeeded(1_000_000), 5264)
assert.deepEqual(packageSizes(1000, "dh"), { sealedKey: 32, locked: 1016 })
assert.deepEqual(packageSizes(1000, "rsa"), { sealedKey: 256, locked: 1016 })

// the toy example: Alice sends 8, Bob has 19, both get 2
assert.equal(modPow(TOY.g, BOB.sk, TOY.p), BOB.pk)
const cap = encap(BOB.pk, ALICE_E)
assert.deepEqual(cap, { enc: 8, shared: 2 })
assert.equal(decap(cap.enc, BOB.sk), 2)
assert.equal(decap(31, BOB.sk), null) // 31 is not 2..21
assert.equal(decap(8 + 23, BOB.sk), null)
assert.equal(validPublic(0), false); assert.equal(validPublic(1), false); assert.equal(validPublic(22), false); assert.equal(validPublic(2), true); assert.equal(validPublic(21), true)
assert.equal(toHex(deriveKey(2, 8, 19)), toHex(hkdf([2], [], [...fromText("toy-hybrid v1"), 8, 19], 16)))
assert.equal(toHex(counterNonce(2, true)), "000000000000000000000201")
assert.equal(toHex(counterNonce(0, false)), "000000000000000000000000")
// the context really is what separates keys: three one-input changes give three different keys
const keys = [deriveKey(2, 8, 19), deriveKey(2, 9, 19), deriveKey(2, 8, 20), deriveKey(3, 8, 19)].map(toHex)
assert.equal(new Set(keys).size, 4)
// malleability of enc: a spelling of enc that is the same number on the clock (8 + 23 = 31) gives the same DH value, so without enc in the
// context the second spelling opens the package; with enc in the context it does not
const clockShared = (spelling: number) => modPow(spelling, BOB.sk, TOY.p)
assert.equal(clockShared(31), clockShared(8))
const plain = chunksOf(FILE)
assert.equal(plain.length, 3); assert.equal(CHUNK_SIZE, 10)
const pkg = sealFile(BOB.pk, ALICE_E, plain)
assert.equal(pkg.chunks.map((c) => c.length).join(), "26,26,25")
assert.equal(openFile(BOB.sk, BOB.pk, pkg).verdict, "opened")
assert.equal(String.fromCharCode(...openFile(BOB.sk, BOB.pk, pkg).plain!.flat()), "Beauty is truth, truth beauty")
// to test the second spelling we open by hand, treating enc as its value on the clock
const open2 = (spelling: number, bindEnc: boolean) => {
  const key = deriveKey(clockShared(spelling), bindEnc ? spelling : 8, BOB.pk, { enc: bindEnc, pk: true })
  return openChunk(key, 0, false, HEADER, pkg.chunks[0])
}
const noBind = sealFile(BOB.pk, ALICE_E, plain, HEADER, { enc: false, pk: true })
const openNoBind = (spelling: number) => openChunk(deriveKey(clockShared(spelling), spelling, BOB.pk, { enc: false, pk: true }), 0, false, HEADER, noBind.chunks[0])
assert.ok(openNoBind(31) && openNoBind(8)) // without enc in the context: both spellings open
assert.ok(open2(8, true)); assert.equal(open2(31, true), null) // with enc in the context: only the real one
// the same for Bob's public key: 19 and 42 are the same number on the clock
const pkSpell = (spelling: number, bindPk: boolean) => openChunk(deriveKey(2, 8, spelling, { enc: true, pk: bindPk }), 0, false, HEADER, sealFile(BOB.pk, ALICE_E, plain, HEADER, { enc: true, pk: bindPk }).chunks[0])
assert.ok(pkSpell(19, false) && pkSpell(42, false)); assert.ok(pkSpell(19, true)); assert.equal(pkSpell(42, true), null)

// tampering, dropping, reordering, truncation
const flip = (p: typeof pkg, i: number): typeof pkg => ({ ...p, chunks: p.chunks.map((c, j) => (j === i ? c.map((x, k) => (k === 0 ? x ^ 1 : x)) : c)) })
assert.match(openFile(BOB.sk, BOB.pk, flip(pkg, 1)).verdict, /chunk 2/)
assert.match(openFile(BOB.sk, BOB.pk, { ...pkg, chunks: pkg.chunks.slice(0, 2) }).verdict, /chunk 2/) // last chunk dropped: chunk 2 was not sealed as the last
assert.match(openFile(BOB.sk, BOB.pk, { ...pkg, chunks: [pkg.chunks[1], pkg.chunks[0], pkg.chunks[2]] }).verdict, /chunk 1/)
assert.match(openFile(BOB.sk, BOB.pk, { ...pkg, chunks: [pkg.chunks[0], pkg.chunks[2]] }).verdict, /chunk 2/)
assert.match(openFile(BOB.sk, BOB.pk, { ...pkg, chunks: [...pkg.chunks, pkg.chunks[0]] }).verdict, /chunk 3|chunk 4/)
// without the last mark, a dropped final chunk is invisible
const open = sealFile(BOB.pk, ALICE_E, plain, HEADER, undefined, false)
const cut = openFile(BOB.sk, BOB.pk, { ...open, chunks: open.chunks.slice(0, 2) }, HEADER, undefined, false)
assert.equal(cut.verdict, "opened"); assert.equal(String.fromCharCode(...cut.plain!.flat()), "Beauty is truth, tru")
// reusing e: same key, same nonces, so the two ciphertexts XOR to the two plaintexts XORed
const f2 = fromText("Ugliness is a lie, a lie false!".slice(0, 29))
const p2 = sealFile(BOB.pk, ALICE_E, chunksOf(f2))
const x = pkg.chunks[0].slice(0, 10).map((v, i) => v ^ p2.chunks[0][i]), y = FILE.slice(0, 10).map((v, i) => v ^ f2[i])
assert.deepEqual(x, y)
// a different header (aad) refuses
assert.match(openFile(BOB.sk, BOB.pk, pkg, fromText("other.txt")).verdict, /chunk 1/)

// toy AEAD matches node's HMAC and round trips
{
  const key = deriveKey(2, 8, 19), nonce = counterNonce(0, false), aad = HEADER, msg = plain[0]
  const blob = toySeal(key, nonce, aad, msg)
  const ks = createHmac("sha256", Buffer.from(key)).update(Buffer.concat([Buffer.from("ks"), Buffer.from(nonce), Buffer.from([0, 0, 0, 0])])).digest()
  assert.deepEqual(blob.slice(0, msg.length), msg.map((m, i) => m ^ ks[i]))
  assert.deepEqual(toyOpen(key, nonce, aad, blob), msg)
  assert.equal(toyOpen(key, nonce, aad, blob.map((v, i) => (i === 0 ? v ^ 1 : v))), null)
}
assert.equal(toHex(sealChunk(deriveKey(2, 8, 19), 0, false, HEADER, plain[0])), toHex(pkg.chunks[0]))
console.log("hybrid ok")
