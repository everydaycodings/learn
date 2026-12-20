// Checks lib/basics.ts: Base64 against RFC 4648 section 10 and Node's own Base64, SHA-256 against the NIST "abc" example,
// AES-128-GCM against node:crypto, and the lab helpers (RFC 7617 Basic header, JWT, PIN search).
// Run: node lib/__checks__/basics.check.ts
import { createCipheriv, createHash, createHmac } from "node:crypto"
import * as b from "../basics.ts"

let failed = false
const eq = (name: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`FAIL  ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); failed = true }
}
const enc = (s: string) => b.base64Encode(b.fromText(s))

// RFC 4648 section 10
const rfc: [string, string][] = [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]]
for (const [plain, coded] of rfc) {
  eq(`rfc4648 encode "${plain}"`, enc(plain), coded)
  eq(`rfc4648 decode "${coded}"`, b.base64Decode(coded), b.fromText(plain))
}
// The lesson's example, the three padding cases, and RFC 7617's Basic header
eq("Hi Bob", enc("Hi Bob"), "SGkgQm9i")
eq("Hi B", enc("Hi B"), "SGkgQg==")
eq("Hi", enc("Hi"), "SGk=")
eq("rfc7617", "Basic " + enc("Aladdin:open sesame"), "Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==")
// RFC 4648 table 1 spot checks
eq("alphabet", [b.ALPHABET[0], b.ALPHABET[26], b.ALPHABET[52], b.ALPHABET[62], b.ALPHABET[63], b.ALPHABET.length], ["A", "a", "0", "+", "/", 64])
// every length 0..70 and every byte value against Node, plus the url variant and the round trip
for (let n = 0; n <= 70; n++) {
  const d = Array.from({ length: n }, (_, i) => (i * 37 + n * 11) & 255)
  const want = Buffer.from(d).toString("base64")
  eq(`node base64 len ${n}`, b.base64Encode(d), want)
  eq(`node base64url len ${n}`, b.base64UrlEncode(d), Buffer.from(d).toString("base64url"))
  eq(`round trip len ${n}`, b.base64Decode(want), d)
  eq(`url round trip len ${n}`, b.base64UrlDecode(b.base64UrlEncode(d)), d)
}
eq("all byte values", b.base64Decode(b.base64Encode(Array.from({ length: 256 }, (_, i) => i))), Array.from({ length: 256 }, (_, i) => i))
// the decoder's rules: each of these is refused with null
for (const bad of ["Zg=", "Zg", "Zm9v=", "=Zm9", "Zg==Zg==", "Zm9!", "Zm 9", "Zh==", "Zm9=", "Z===", "====", "Zm9vYg=a"]) eq(`reject ${JSON.stringify(bad)}`, b.base64Decode(bad), null)
// "Zh==" has the same first byte as "Zg==" but its leftover bits are not zero: two spellings of one byte would break "one string per input"
eq("zh leftover bits", [b.base64Decode("Zg=="), b.base64Decode("Zh==")], [[102], null])
eq("empty decodes", b.base64Decode(""), [])
// group arithmetic for the example: 48 69 20 = 0x486920, and its four 6-bit numbers
eq("join24", b.join24([0x48, 0x69, 0x20]).toString(16), "486920")
eq("split6", b.split6(0x486920), [18, 6, 36, 32])
eq("size", [enc("Hi Bob").length, b.base64Encode(Array(100).fill(1)).length], [8, 136])
eq("hex and url relatives", [b.toHex(b.MESSAGE), b.percentEncode(b.fromText("Hi Bob!")), b.base64UrlEncode([0xfb, 0xff])], ["486920426f62", "Hi%20Bob%21", "-_8"])

// SHA-256, NIST example "abc" (FIPS 180-4), and Node
eq("sha256 abc", b.toHex(b.sha256(b.fromText("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
eq("sha256 Hi Bob", b.toHex(b.sha256(b.MESSAGE)), createHash("sha256").update("Hi Bob").digest("hex"))
// flipping one bit changes about half of the 256 bits; the lesson quotes these numbers
const counts = Array.from({ length: 48 }, (_, i) => b.hashBitsChanged(b.MESSAGE, i))
eq("avalanche bits 0,7,8,47", [counts[0], counts[7], counts[8], counts[47]], [126, 132, 123, 124])
eq("avalanche range", [Math.min(...counts), Math.max(...counts), counts.reduce((a, c) => a + c, 0) / 48], [109, 147, 126.64583333333333])

// AES-128-GCM against node:crypto: nonce || ciphertext || tag
const nodeSeal = (msg: Buffer, key: number[], nonce: number[]) => {
  const c = createCipheriv("aes-128-gcm", Buffer.from(key), Buffer.from(nonce))
  const ct = Buffer.concat([c.update(msg), c.final()])
  return { ct: Array.from(ct), tag: Array.from(c.getAuthTag()) }
}
for (const n of [1, 2, 3]) {
  const s = b.seal(b.MESSAGE, b.DEMO_KEY, b.demoNonce(n)), want = nodeSeal(Buffer.from("Hi Bob"), b.DEMO_KEY, b.demoNonce(n))
  eq(`gcm vs node, nonce ${n}`, [s.ct, s.tag], [want.ct, want.tag])
}
const s1 = b.seal(b.MESSAGE, b.DEMO_KEY, b.demoNonce(1)), s2 = b.seal(b.MESSAGE, b.DEMO_KEY, b.demoNonce(2)), s1b = b.seal(b.MESSAGE, b.DEMO_KEY, b.demoNonce(1))
eq("same nonce, same output", b.toHex(s1.ct) === b.toHex(s1b.ct), true)
eq("new nonce, new output", [b.toHex(s1.ct), b.toHex(s2.ct)], ["f2bc8f21a28b", "0ec01e13bd22"])
eq("open right key", b.open(s1, b.DEMO_KEY), b.MESSAGE)
eq("open wrong key", b.open(s1, Array(16).fill(0)), null)
eq("open changed ciphertext", b.open({ ...s1, ct: s1.ct.map((x, i) => (i ? x : x ^ 1)) }, b.DEMO_KEY), null)
eq("open wrong nonce", b.open({ ...s1, nonce: b.demoNonce(2) }, b.DEMO_KEY), null)

// lab helpers
eq("basic header", b.basicHeader("alice", "hunter2"), "Basic YWxpY2U6aHVudGVyMg==")
eq("pin search", b.crackPin(b.pinHash("4821")), { pin: "4821", tries: 4822 })
eq("pin 0000", b.crackPin(b.pinHash("0000")), { pin: "0000", tries: 1 })
const jwt = b.jwtSign({ sub: "alice", role: "user" })
const [h, p] = jwt.split(".")
eq("jwt hmac vs node", jwt.split(".")[2], createHmac("sha256", b.JWT_SECRET).update(`${h}.${p}`).digest("base64url"))
eq("jwt payload", b.jwtPayload(jwt), { sub: "alice", role: "user" })
eq("jwt valid", b.jwtValid(jwt), true)
eq("jwt edited payload", b.jwtValid(`${h}.${b.base64UrlEncode(b.fromText('{"sub":"alice","role":"admin"}'))}.${jwt.split(".")[2]}`), false)
console.log(failed ? "basics: FAILED" : "basics: ok")
process.exit(failed ? 1 : 0)
