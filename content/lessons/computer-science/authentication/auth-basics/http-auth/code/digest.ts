// HTTP Digest authentication (RFC 7616) with qop=auth: the client's response, a server that stores only HA1 and refuses replays, and the RFC's own test vector. Node built-ins only.
import { createHash, timingSafeEqual } from "node:crypto"

const REALM = "example.com", USER = "alice", PASSWORD = "lantern-5e7b"
const NONCE = "a41f90c3d27b6e58", CNONCE = "9c3e51a7"

type Hash = (text: string) => string
const sha256: Hash = (t) => createHash("sha256").update(t).digest("hex")
const md5: Hash = (t) => createHash("md5").update(t).digest("hex") // RFC 7616 keeps MD5 for old clients and marks it NOT RECOMMENDED.

// @step ha1
const ha1 = (h: Hash, user: string, realm: string, password: string) =>
  h(`${user}:${realm}:${password}`) // @note Everything the server needs to remember about alice. The realm is inside, so the same password gives a different value on another site.

const ha2 = (h: Hash, method: string, uri: string) =>
  h(`${method}:${uri}`) // @note This part ties the response to one method and page, so a response for GET /reports does not fit DELETE /reports.
// @end

// @step response
const response = (h: Hash, h1: string, nonce: string, nc: string, cnonce: string, h2: string) =>
  h(`${h1}:${nonce}:${nc}:${cnonce}:auth:${h2}`) // @note The password never appears. The server's nonce, the client's own cnonce and the counter nc make every response new.

const clientResponse = (h: Hash, user: string, realm: string, password: string, method: string, uri: string, nonce: string, nc: string, cnonce: string) =>
  response(h, ha1(h, user, realm, password), nonce, nc, cnonce, ha2(h, method, uri))
// @end

// @step server
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

class Server {
  issued = new Set<string>()
  last: Record<string, number> = {}
  h: Hash
  users: Record<string, string> // @note users maps a name to HA1. The password itself is never stored.
  constructor(h: Hash, users: Record<string, string>) { this.h = h; this.users = users }

  challenge(nonce: string): string {
    this.issued.add(nonce) // @note A real server picks the nonce at random, and may expire it. It is fixed here so the output repeats.
    return `Digest realm="${REALM}", qop="auth", algorithm=SHA-256, nonce="${nonce}"`
  }

  check(user: string, uri: string, nonce: string, nc: string, cnonce: string, resp: string, method = "GET"): string {
    if (!this.issued.has(nonce)) return "401 stale nonce" // @note Not issued, or let go: send a fresh challenge (RFC 7616 calls this stale).
    if (!/^[0-9a-f]{8}$/.test(nc) || parseInt(nc, 16) === 0) return "401 bad response"
    if (parseInt(nc, 16) <= (this.last[nonce] ?? 0)) return "401 replay" // @note The count rises with every request on one nonce. A count that does not rise is a copy.
    if (!(user in this.users)) return "401 unknown user"
    const want = response(this.h, this.users[user], nonce, nc, cnonce, ha2(this.h, method, uri))
    if (!same(want, resp)) return "401 bad response" // @note Constant-time comparison, as for any secret-derived value.
    this.last[nonce] = parseInt(nc, 16) // @note Counted only after a valid response, so a stranger cannot use up alice's counts with junk.
    return "200 OK"
  }
}
// @end

// @step demo
const line = (label: string, text: string) => console.log(`${label.padEnd(19)}: ${text}`)
const hex8 = (n: number) => n.toString(16).padStart(8, "0")

const mufasa = ["Mufasa", "http-auth@example.org", "Circle of Life", "GET", "/dir/index.html", "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", "00000001", "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ"] as const
line("rfc 7616 sha-256", clientResponse(sha256, ...mufasa)) // @note The RFC 7616 section 3.9.1 example. The same code gives the published value.
line("rfc 7616 md5", clientResponse(md5, ...mufasa))

const h1 = ha1(sha256, USER, REALM, PASSWORD)
line("alice ha1", h1)
line("userhash", sha256(`${USER}:${REALM}`)) // @note With userhash=true the client sends this in place of the name, so the name is not on the wire.
const server = new Server(sha256, { [USER]: h1 })
line("challenge", server.challenge(NONCE))

const alice = (nc: number, password = PASSWORD, nonce = NONCE) =>
  server.check(USER, "/reports", nonce, hex8(nc), CNONCE, clientResponse(sha256, USER, REALM, password, "GET", "/reports", nonce, hex8(nc), CNONCE))

line("alice response", clientResponse(sha256, USER, REALM, PASSWORD, "GET", "/reports", NONCE, "00000001", CNONCE))
line("first request", alice(1))
line("sent again", alice(1)) // @note The same bytes a second time: the count did not rise.
line("next request", alice(2))
line("wrong password", alice(3, "guess"))
line("stranger, junk nc", server.check(USER, "/reports", NONCE, "ffffffff", CNONCE, "0".repeat(64)))
line("alice, next count", alice(3)) // @note The junk did not spend count 3, so alice carries on.
line("unknown nonce", alice(1, PASSWORD, "n-never-issued"))
line("stolen ha1 only", server.check(USER, "/reports", NONCE, "00000004", "00ff00ff", response(sha256, h1, NONCE, "00000004", "00ff00ff", ha2(sha256, "GET", "/reports")))) // @note Someone who holds HA1 needs no password: HA1 is all the response is made from.
// @end
