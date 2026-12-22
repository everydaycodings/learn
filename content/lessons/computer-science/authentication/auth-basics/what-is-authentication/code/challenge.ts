// Challenge-response login with HMAC-SHA-256: alice proves she knows a secret without sending it, and a copy of her answer is refused.
import { createHmac, timingSafeEqual } from "node:crypto"

const SITE = "example.com"
const SECRET = "lantern-5e7b" // shared by alice and the server; in real life it comes from a secrets store

// @step respond
function respond(secret: string, user: string, nonce: string): string {
  const text = `${SITE}|${user}|${nonce}` // @note The answer covers the site, the user and the nonce, so it cannot be reused for another site, user or login.
  return createHmac("sha256", secret).update(text).digest("hex") // @note A keyed fingerprint of that text. Only someone with the secret can make it, and the secret itself is never sent.
}
// @end

const issued = ["n-7f3a9c", "n-2d81e4"] // nonces the server handed out
const used: string[] = []

// @step verify
function verify(user: string, nonce: string, response: string): string {
  if (!issued.includes(nonce)) return "unknown challenge" // @note A nonce the server never issued: nothing to check against.
  if (used.includes(nonce)) return "already used" // @note Each challenge works once. A copied answer arrives with a nonce that is already spent.
  used.push(nonce) // @note Spend it before comparing, so a wrong answer also uses up the challenge.
  const expected = Buffer.from(respond(SECRET, user, nonce)) // @note The server makes the answer itself from the secret it holds.
  const got = Buffer.from(response)
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return "bad response" // @note A comparison that takes the same time wherever the two differ, so timing leaks nothing.
  return "accepted"
}
// @end

// @step demo
console.log("challenge text     :", `${SITE}|alice|n-7f3a9c`)
const answer = respond(SECRET, "alice", "n-7f3a9c")
console.log("response           :", answer)
console.log("first login        :", verify("alice", "n-7f3a9c", answer))
console.log("same answer again  :", verify("alice", "n-7f3a9c", answer)) // @note An attacker who copied the answer from the network gets refused.
console.log("answer 1 on nonce 2:", verify("alice", "n-2d81e4", answer)) // @note The answer fits only the nonce it was made for.
console.log("never issued       :", verify("alice", "n-c05b17", respond(SECRET, "alice", "n-c05b17")))
// @end
