// Signing and verifying a webhook with Node's built-in crypto.
import { createHmac, timingSafeEqual } from "node:crypto"

const SECRET = "key-4f9a2c" // In production this comes from a secrets manager, never from source code.
const TOLERANCE = 300 // seconds a request may be old or early

// @step sign
function sign(secret: string, timestamp: number, body: string): string {
  const signed = `${timestamp}.${body}` // @note The timestamp is part of what is signed, so an attacker cannot change it without breaking the signature.
  return createHmac("sha256", secret).update(signed).digest("hex") // @note The library does the HMAC. Never write your own in production.
}
// @end

function verify(secret: string, body: string, timestamp: number, signature: string, now: number): string {
  // @step check
  const expected = Buffer.from(sign(secret, timestamp, body)) // @note Make the signature again from exactly the bytes that arrived.
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "rejected: bad signature" // @note A comparison that takes the same time wherever the two differ. timingSafeEqual throws on different lengths, so check that first.
  // @end
  // @step age
  if (Math.abs(now - timestamp) > TOLERANCE) return "rejected: too old" // @note A genuine, correctly signed request can still be a copy sent again later. Reject anything too old.
  return "accepted"
  // @end
}

// @step demo
const body = "pay=100&to=alice"
const t = 1700000000
const sig = sign(SECRET, t, body)
console.log("signature :", sig)
console.log("fresh     :", verify(SECRET, body, t, sig, t + 60))
console.log("tampered  :", verify(SECRET, "pay=900&to=alice", t, sig, t + 60)) // @note The body changed, so the signature no longer fits.
console.log("replayed  :", verify(SECRET, body, t, sig, t + 3600)) // @note The same genuine request an hour later. The signature is fine, the age is not.
// @end
