// HTTP Basic authentication (RFC 7617) for real: build the header, check it, then show what a captured copy gives away. Node built-ins only.
import { createHmac, timingSafeEqual } from "node:crypto"

const USER = "alice", PASSWORD = "lantern-5e7b"
const REALM = "example.com"
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// @step header
function basicHeader(user: string, password: string): string {
  return "Basic " + Buffer.from(`${user}:${password}`).toString("base64") // @note user, a colon, the password, written as base64. Base64 only turns bytes into text. It hides nothing.
}
// @end

// @step server
function parseBasic(header: string | null): [string, string] | null {
  if (!header || !header.startsWith("Basic ")) return null // @note No header, or another scheme: the server cannot read it.
  const b64 = header.slice(6)
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64) || b64.length % 4 !== 0) return null // @note Bad base64.
  const text = Buffer.from(b64, "base64").toString()
  const i = text.indexOf(":") // @note Split at the first colon. A user-id has no colon, so a colon in the password stays in the password.
  return i < 0 ? null : [text.slice(0, i), text.slice(i + 1)]
}

function server(header: string | null): string {
  const got = parseBasic(header)
  if (!got) return `401 WWW-Authenticate: Basic realm="${REALM}", charset="UTF-8"` // @note 401 plus a challenge: the server says which scheme to use. RFC 9110 requires this header on a 401.
  const ok = same(got[0], USER) && same(got[1], PASSWORD) // @note Both parts compared in constant time.
  return ok ? "200 OK" : "401 wrong user or password" // @note The same message for a wrong user and a wrong password, so the reply does not say which exists.
}
// @end

// @step sniff
function sniff(captured: string): string {
  return Buffer.from(captured.slice(6), "base64").toString() // @note The attacker needs no key. Anyone who copies the header reads user:password.
}
// @end

const answer = (nonce: string) => createHmac("sha256", PASSWORD).update(`${REALM}|${USER}|${nonce}`).digest("hex")
const spent = new Set<string>()

// @step once
function challengeLogin(nonce: string, response: string): string {
  if (spent.has(nonce)) return "already used" // @note The same copy, sent again, meets a nonce that is already spent.
  spent.add(nonce)
  return same(answer(nonce), response) ? "accepted" : "bad response"
}
// @end

// @step demo
const sent = basicHeader(USER, PASSWORD)
console.log("header sent          :", sent)
console.log("no header            :", server(null))
console.log("right password       :", server(sent))
console.log("wrong password       :", server(basicHeader(USER, "guess")))
console.log("read from the wire   :", sniff(sent)) // @note A captured Basic header over plain HTTP is the password.
console.log("captured, sent again :", server(sent)) // @note Replay works: the header is the same every time.
console.log("password with colons :", parseBasic(basicHeader(USER, "a:b:c"))!.join("|"))
const copy = answer("n-7f3a9c")
console.log("challenge, first try :", challengeLogin("n-7f3a9c", copy))
console.log("challenge, copy sent :", challengeLogin("n-7f3a9c", copy)) // @note The copy gives away no password and cannot be sent again.
// @end
