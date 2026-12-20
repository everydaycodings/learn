// HKDF-SHA-256 (RFC 5869) from scratch, on top of Node's own HMAC.
import { createHmac } from "node:crypto"

const HASH_LEN = 32 // SHA-256 makes 32 bytes
const hmacSha256 = (key: Buffer, msg: Buffer): Buffer => createHmac("sha256", key).update(msg).digest()

// @step extract
function extract(salt: Buffer, secret: Buffer): Buffer {
  return hmacSha256(salt.length ? salt : Buffer.alloc(HASH_LEN), secret) // @note One HMAC. The salt is the HMAC key and the secret is the message. No salt means 32 zero bytes. The result, the PRK, is 32 bytes that look random.
}
// @end

// @step expand
function expand(prk: Buffer, info: Buffer, length: number): Buffer {
  if (length > 255 * HASH_LEN) throw new RangeError("HKDF cannot make more than 255 blocks") // @note The counter below is one byte and starts at 1, so 255 blocks of 32 bytes is the most there is.
  const out: Buffer[] = []
  let block = Buffer.alloc(0)
  for (let counter = 1; counter <= Math.ceil(length / HASH_LEN); counter++) { // @note One block for every 32 bytes wanted, rounded up.
    block = hmacSha256(prk, Buffer.concat([block, info, Buffer.from([counter])])) // @note The previous block, the label, and a one-byte counter. The PRK is the HMAC key.
    out.push(block)
  }
  return Buffer.concat(out).subarray(0, length) // @note The last block is cut to fit. Asking for less never gives different bytes, only fewer.
}
// @end

// @step hkdf
const hkdf = (secret: Buffer, salt: Buffer, info: Buffer, length: number): Buffer => expand(extract(salt, secret), info, length) // @note The whole function: concentrate, then stretch.
// @end

// @step check
const rfcCase = (ikm: string, salt: string, info: string, length: number, want: string): boolean =>
  hkdf(Buffer.from(ikm, "hex"), Buffer.from(salt, "hex"), Buffer.from(info, "hex"), length).toString("hex") === want
// @end

// @step demo
console.log("rfc 5869 case 1 :", rfcCase("0b".repeat(22), "000102030405060708090a0b0c", "f0f1f2f3f4f5f6f7f8f9", 42, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865") ? "ok" : "WRONG") // @note Published answers, so a typo in the code shows up here.
console.log("rfc 5869 case 3 :", rfcCase("0b".repeat(22), "", "", 42, "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8") ? "ok" : "WRONG") // @note Case 3 has no salt and no info.
const secret = Buffer.from("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02", "hex") // @note Our running secret: the 32 bytes two sides agreed on.
const salt = Buffer.from("salt-8e31c2a7d4")
const prk = extract(salt, secret)
console.log("prk     :", prk.toString("hex"))
console.log("c2s     :", expand(prk, Buffer.from("example v1 client to server key"), 32).toString("hex")) // @note One label per job. Different labels give unrelated keys.
console.log("s2c     :", expand(prk, Buffer.from("example v1 server to client key"), 32).toString("hex"))
console.log("nonce   :", expand(prk, Buffer.from("example v1 nonce base"), 12).toString("hex"))
try {
  expand(prk, Buffer.from("x"), 255 * HASH_LEN + 1)
} catch {
  console.log("too long: refused") // @note HKDF cannot stretch without limit.
}
// @end
