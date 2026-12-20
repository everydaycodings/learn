// Run: node lib/__checks__/chacha.check.ts
// Vectors: RFC 8439 sections 2.1.1, 2.3.2, 2.4.2, 2.6.2 and 2.8.2; XChaCha draft (draft-irtf-cfrg-xchacha-03) 2.2.1 and A.1.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv } from "node:crypto"
import { RFC, avalanche, block, blockWords, encrypt, fromHex, hchacha20, open, poly1305, polyKey, quarterRound, recoverKey, roundStates, seal, setup, spread, toHex, unQuarterRound, word, xchachaSeal } from "../chacha.ts"

const hexw = (w: number[]) => w.map(word).join(" ")
// 2.1.1 quarter round
assert.deepEqual(quarterRound(...RFC.qr), [0xea2a92f4, 0xcb1cf8ce, 0x4581472e, 0x5881c4bb])
assert.deepEqual(unQuarterRound(0xea2a92f4, 0xcb1cf8ce, 0x4581472e, 0x5881c4bb), RFC.qr)
// 2.3.2 block: setup, after 20 rounds, after the final addition, serialized
const st = setup(RFC.key, 1, RFC.nonce)
assert.equal(hexw(st), "61707865 3320646e 79622d32 6b206574 03020100 07060504 0b0a0908 0f0e0d0c 13121110 17161514 1b1a1918 1f1e1d1c 00000001 09000000 4a000000 00000000")
assert.equal(hexw(roundStates(st)[20]), "837778ab e238d763 a67ae21e 5950bb2f c4f2d0c7 fc62bb2f 8fa018fc 3f5ec7b7 335271c2 f29489f3 eabda8fc 82e46ebd d19c12b4 b04e16de 9e83d0cb 4e3c50a2")
assert.equal(hexw(blockWords(st)), "e4e7f110 15593bd1 1fdd0f50 c47120a3 c7f4d1c7 0368c033 9aaa2204 4e6cd4c3 466482d2 09aa9f07 05d7c214 a2028bd9 d19c12b5 b94e16de e883d0cb 4e3c50a2")
assert.equal(toHex(block(RFC.key, 1, RFC.nonce)), "10f1e7e4d13b5915500fdd1fa32071c4c7d1f4c733c068030422aa9ac3d46c4ed2826446079faa0914c2d705d98b02a2b5129cd1de164eb9cbd083e8a2503c4e")
// 2.4.2 encryption
const ct = "6e2e359a2568f98041ba0728dd0d6981e97e7aec1d4360c20a27afccfd9fae0bf91b65c5524733ab8f593dabcd62b3571639d624e65152ab8f530c359f0861d807ca0dbf500d6a6156a38e088a22b65e52bc514d16ccf806818ce91ab77937365af90bbf74a35be6b40b8eedf2785e42874d"
assert.equal(toHex(encrypt(RFC.key, 1, RFC.encNonce, RFC.sunscreen)), ct)
assert.equal(toHex(encrypt(RFC.key, 1, RFC.encNonce, fromHex(ct))), toHex(RFC.sunscreen))
// 2.6.2 one-time key
assert.equal(toHex(polyKey(RFC.aeadKey, fromHex("000000000001020304050607"))), "8ad5a08b905f81cc815040274ab29471a833b637e3fd0da508dbb8e2fdd1a646")
// 2.8.2 AEAD
const sealed = seal(RFC.aeadKey, RFC.aeadNonce, RFC.aad, RFC.sunscreen)
assert.equal(toHex(sealed.ciphertext), "d31a8d34648e60db7b86afbc53ef7ec2a4aded51296e08fea9e2b5a736ee62d63dbea45e8ca9671282fafb69da92728b1a71de0a9e060b2905d6a5b67ecd3b3692ddbd7f2d778b8c9803aee328091b58fab324e4fad675945585808b4831d7bc3ff4def08e4b7a9de576d26586cec64b6116")
assert.equal(toHex(sealed.tag), "1ae10b594f09e26a7e902ecbd0600691")
assert.equal(toHex(open(RFC.aeadKey, RFC.aeadNonce, RFC.aad, sealed.ciphertext, sealed.tag)!), toHex(RFC.sunscreen))
const bad = sealed.ciphertext.slice(); bad[0] ^= 1
assert.equal(open(RFC.aeadKey, RFC.aeadNonce, RFC.aad, bad, sealed.tag), null)
// against Node's OpenSSL, on messages of lengths that cross block edges
for (const n of [0, 1, 15, 16, 17, 63, 64, 65, 130]) {
  const m = Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255), a = [1, 2, 3]
  const c = createCipheriv("chacha20-poly1305", Buffer.from(RFC.aeadKey), Buffer.from(RFC.aeadNonce), { authTagLength: 16 })
  ;(c as unknown as { setAAD(b: Buffer): void }).setAAD(Buffer.from(a))
  const o = Buffer.concat([c.update(Buffer.from(m)), c.final()]), t = c.getAuthTag()
  const mine = seal(RFC.aeadKey, RFC.aeadNonce, a, m)
  assert.equal(toHex(mine.ciphertext), o.toString("hex")); assert.equal(toHex(mine.tag), t.toString("hex"))
  const d = createDecipheriv("chacha20-poly1305", Buffer.from(RFC.aeadKey), Buffer.from(RFC.aeadNonce), { authTagLength: 16 })
  ;(d as unknown as { setAAD(b: Buffer): void }).setAAD(Buffer.from(a)); d.setAuthTag(Buffer.from(mine.tag)); d.update(Buffer.from(mine.ciphertext)); d.final()
}
// Poly1305 on its own: RFC 8439 2.5.2
const pk = fromHex("85d6be7857556d337f4452fe42d506a80103808afb0db2fd4abff6af4149f51b")
assert.equal(toHex(poly1305(pk, Array.from(new TextEncoder().encode("Cryptographic Forum Research Group")))), "a8061dc1305136c6c22b8baf0c0127a9")
// XChaCha20: draft 2.2.1 and A.1
const xk = hchacha20(RFC.key, fromHex("000000090000004a0000000031415927"))
assert.equal(toHex(xk), "82413b4227b27bfed30e42508a877d73a0f9e4d58a74a853c12ec41326d3ecdc")
const x = xchachaSeal(RFC.aeadKey, fromHex("404142434445464748494a4b4c4d4e4f5051525354555657"), RFC.aad, RFC.sunscreen)
assert.equal(toHex(x.ciphertext.slice(0, 16)), "bd6d179d3e83d43b9576579493c0e939")
assert.equal(toHex(x.tag), "c0875924c1c7987947deafd8780acf49")
// diffusion and the final addition
const sp = spread(st, 12, 0)
assert.deepEqual(sp[0].filter(Boolean), [1]) // before round 1, one bit differs
assert.ok(sp[4].every((n) => n > 0)) // by round 4 every word differs
const av = avalanche(RFC.key, 1, RFC.nonce)
assert.ok(av.avg > 250 && av.avg < 262, `avalanche ${av.avg}`)
const ks = block(RFC.key, 1, RFC.nonce, { finalAdd: false })
assert.equal(toHex(recoverKey(ks)), toHex(RFC.key)) // no final addition: the rounds run backwards and give the key away
assert.notEqual(toHex(recoverKey(block(RFC.key, 1, RFC.nonce))), toHex(RFC.key))
console.log("chacha ok")
