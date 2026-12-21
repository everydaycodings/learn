// A JSON Web Token signed with HMAC-SHA-256 (HS256), built from primitives, and a verifier that checks everything itself.
import { createHmac, timingSafeEqual } from "node:crypto"

const KEY = "demo-hs256-key-not-a-real-secret" // In production this comes from a secrets manager, never from source code.
const ISSUER = "https://auth.example.test"
const AUDIENCE = "shop-api"
const LEEWAY = 30 // seconds of clock skew we forgive

// @step encoding
const b64e = (data: Buffer): string => data.toString("base64url") // @note Base64url: 64 safe characters, with - and _ instead of + and /, and no = padding.

function b64d(text: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null // @note Node's decoder skips characters outside the alphabet instead of failing. Check the alphabet first.
  const data = Buffer.from(text, "base64url")
  return b64e(data) === text ? data : null // @note Encode it again and compare. That refuses a lone last character and leftover bits that are not zero.
}
// @end

// @step sign
function sign(header: string, payload: string): string {
  const signingInput = b64e(Buffer.from(header)) + "." + b64e(Buffer.from(payload)) // @note The signature covers these exact characters: both parts as base64url, joined by a dot.
  const mac = createHmac("sha256", KEY).update(signingInput).digest() // @note HMAC-SHA-256 with a 32-byte key. RFC 7518 asks for a key at least as long as the hash output.
  return signingInput + "." + b64e(mac)
}
// @end

function readObject(part: string): Record<string, unknown> | null {
  const data = b64d(part)
  if (data === null) return null
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data)) // @note fatal: true refuses bytes that are not valid UTF-8 instead of replacing them.
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function verify(token: string, now: number): string {
  // @step shape
  const parts = token.split(".")
  if (parts.length !== 3) return "rejected: malformed" // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
  const header = readObject(parts[0])
  const given = b64d(parts[2])
  if (header === null || given === null) return "rejected: malformed"
  // @end
  // @step algorithm
  if (header.alg !== "HS256") return "rejected: algorithm" // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
  // @end
  // @step signature
  const expected = createHmac("sha256", KEY).update(parts[0] + "." + parts[1]).digest() // @note Compute the signature again from the characters that arrived, not from re-encoded JSON.
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "rejected: bad signature" // @note Constant time. timingSafeEqual throws on different lengths, so check the length first.
  // @end
  // @step claims
  const claims = readObject(parts[1]) // @note Only now is the payload trusted enough to read.
  if (claims === null) return "rejected: malformed"
  const exp = claims.exp
  if (typeof exp !== "number" || !Number.isInteger(exp)) return "rejected: bad exp" // @note Missing, text, null, a fraction or true all fail.
  if (now >= exp + LEEWAY) return "rejected: expired" // @note exp is the first second the token is no longer good. The leeway forgives a clock that is a little off.
  if (claims.iss !== ISSUER) return "rejected: wrong issuer"
  if (claims.aud !== AUDIENCE) return "rejected: wrong audience" // @note A token made for another service must not work here, even with a real signature.
  return `accepted sub=${claims.sub} role=${claims.role}`
  // @end
}

const payload = (role = "user", aud = "shop-api", exp = ',"exp":1700000900') =>
  `{"iss":"https://auth.example.test","sub":"alice","aud":"${aud}","role":"${role}","iat":1700000000${exp}}`

const HEADER = '{"alg":"HS256","typ":"JWT"}'
const NOW = 1700000300

// @step demo
const token = sign(HEADER, payload())
const [head, body, signature] = token.split(".")
console.log("token         :", token)

// RFC 7515 appendix A.1: the published example and its key
const a1Key = b64d("AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow")!
const a1Input = "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
const a1Sig = b64e(createHmac("sha256", a1Key).update(a1Input).digest())
console.log("rfc 7515 A.1  :", a1Sig === "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk" ? "ok" : "WRONG") // @note The signature in the RFC's own example, made by our code.

console.log("genuine       :", verify(token, NOW))
console.log("edited role   :", verify(head + "." + b64e(Buffer.from(payload("admin"))) + "." + signature, NOW)) // @note Someone changed user to admin and kept the old signature.
console.log("alg none      :", verify(b64e(Buffer.from('{"alg":"none","typ":"JWT"}')) + "." + b64e(Buffer.from(payload("admin"))) + ".", NOW)) // @note A token that claims to need no signature at all.
console.log("expired       :", verify(token, NOW + 700)) // @note The same genuine token, 700 seconds later: 1000 seconds after it was made, long past its 900.
console.log("other aud     :", verify(sign(HEADER, payload("user", "admin-api")), NOW)) // @note Signed with the right key, for a different service.
console.log("exp as text   :", verify(sign(HEADER, payload("user", "shop-api", ',"exp":"1700000900"')), NOW))
console.log("no exp        :", verify(sign(HEADER, payload("user", "shop-api", "")), NOW))
console.log("two parts     :", verify(head + "." + body, NOW))
console.log("padding added :", verify(token + "=", NOW)) // @note Without the alphabet check some decoders would take this. Ours refuses it.
// @end
