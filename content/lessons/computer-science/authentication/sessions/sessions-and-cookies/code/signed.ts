// A signed cookie with no store: the value carries the user and an expiry, and an HMAC tag from a server key proves nobody changed them.
// Node built-ins only. The key is a demo value: a real one is 32 random bytes kept out of the code.
import { createHmac, timingSafeEqual } from "node:crypto"

const KEY = Buffer.from("example.com demo key, not a secret")

// @step sign
function sign(user: string, expires: number): string {
  const body = `${user}.${expires}` // @note What the cookie says: who, and until when (seconds on the server's clock).
  const tag = createHmac("sha256", KEY).update(body).digest("hex") // @note HMAC-SHA-256 of the body with the server's key. Only someone with the key can make a tag that fits.
  return `${body}.${tag}`
}
// @end

// @step verify
function verify(value: string, now: number): string {
  const b = value.lastIndexOf("."), a = value.lastIndexOf(".", b - 1) // @note Split from the right: the tag is the last piece and the expiry the one before, so a dot inside a name cannot confuse it.
  if (a < 1) return "none (malformed)"
  const body = value.slice(0, b), expires = value.slice(a + 1, b), tag = value.slice(b + 1)
  if (!/^[0-9]+$/.test(expires) || !/^[0-9a-f]{64}$/.test(tag)) return "none (malformed)"
  const want = createHmac("sha256", KEY).update(body).digest()
  if (!timingSafeEqual(want, Buffer.from(tag, "hex"))) return "none (tampered)" // @note Compare in constant time, and before looking at anything else in the cookie.
  if (now >= Number(expires)) return "none (expired)" // @note A valid tag does not make an old cookie good. The expiry is inside the signed part, so it cannot be moved.
  return value.slice(0, a)
}
// @end

const cookie = sign("alice", 28800)
console.log(`cookie              : ${cookie}`)
console.log(`t=100               : ${verify(cookie, 100)}`)
console.log(`t=28799             : ${verify(cookie, 28799)}`)
console.log(`t=28800             : ${verify(cookie, 28800)}`)
console.log(`alice changed to bob: ${verify(cookie.replace("alice", "bob"), 100)}`)
console.log(`expiry moved on     : ${verify(cookie.replace(".28800.", ".99999."), 100)}`)
console.log(`tag cut short       : ${verify(cookie.slice(0, -2), 100)}`)
console.log(`no tag at all       : ${verify("alice.28800", 100)}`)
console.log(`after logout, t=200 : ${verify(cookie, 200)} (nothing on the server can say no before the expiry)`)
