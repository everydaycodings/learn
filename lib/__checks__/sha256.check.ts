// Checks lib/sha256.ts against FIPS 180-4 / NIST example values and against Node's own SHA-256.
// Run: node lib/__checks__/sha256.check.ts
import { createHash } from "node:crypto"
import { H0, K, bitDiff, extend, fromText, gluePad, hashFrom, hmac, pad, sha256, toHex, trace, word } from "../sha256.ts"

let failed = false
const eq = (name: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`FAIL  ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); failed = true }
}
const node = (b: number[]) => createHash("sha256").update(Buffer.from(b)).digest("hex")

// FIPS 180-4 section 5.3.3 and 4.2.2: first and last constants
eq("H0", H0.map(word).join(" "), "6a09e667 bb67ae85 3c6ef372 a54ff53a 510e527f 9b05688c 1f83d9ab 5be0cd19")
eq("K first/last", [K[0], K[1], K[62], K[63]].map(word), ["428a2f98", "71374491", "bef9a3f7", "c67178f2"])
// NIST "SHA-256 example" (abc), and the two-block message from the same document
eq("abc", toHex(sha256(fromText("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
eq("empty", toHex(sha256([])), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
const two = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"
eq("two blocks", toHex(sha256(fromText(two))), "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1")
// FIPS 180-4 appendix B.1: padded "abc" ends in the length 24 bits = 0x18
const p = pad(fromText("abc"))
eq("pad abc", [p.length, p[3], p[4], p[63]], [64, 0x80, 0, 0x18])
eq("blocks for 55/56 bytes", [pad(new Array(55).fill(0)).length, pad(new Array(56).fill(0)).length], [64, 128])
// round 0 of the "abc" example, FIPS 180-4 / NIST example values: a = 5d6aebcd, e = fa2a4622
const r0 = trace(fromText("abc")).blocks[0].rounds[0].after
eq("abc round 0", [word(r0[0]), word(r0[4])], ["5d6aebcd", "fa2a4622"])
// every length from 0 to 200 against Node
for (let n = 0; n <= 200; n++) { const m = Array.from({ length: n }, (_, i) => (i * 7 + n) & 255); eq(`len ${n}`, toHex(sha256(m)), node(m)) }
// length extension: forged tag is the real hash of secret || msg || glue || extra
const secret = fromText("key-0123456789ab"), msg = fromText("amount=100")
const tag = sha256([...secret, ...msg])
const f = extend(tag, secret.length, msg, fromText("&amount=9999"))
eq("extension", toHex(f.tag), toHex(sha256([...secret, ...f.message])))
eq("glue length", (secret.length + msg.length + gluePad(secret.length + msg.length).length) % 64, 0)
eq("hashFrom H0 = sha256", toHex(hashFrom(H0, 0, fromText("abc"))), toHex(sha256(fromText("abc"))))
eq("bitDiff", bitDiff([0xff], [0x0f]), 4)
// RFC 4231 test case 1 for HMAC-SHA-256
eq("hmac rfc4231 #1", toHex(hmac(new Array(20).fill(0x0b), fromText("Hi There"))), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")
console.log(failed ? "sha256: FAILED" : "sha256: ok")
process.exit(failed ? 1 : 0)
