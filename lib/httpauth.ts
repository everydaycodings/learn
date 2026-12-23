// Numbers for "HTTP authentication schemes": the framework of RFC 9110 section 11, Basic (RFC 7617), Digest (RFC 7616)
// and Bearer (RFC 6750). Running example: alice at example.com. Checked in lib/__checks__/httpauth.check.ts.
import { sha256, toHex, fromText, type Bytes } from "./hmac.ts"
import { basicHeader, textEqual } from "./authn.ts"

export { basicHeader }
export const SITE = "example.com"
export const USER = "alice"
export const PASSWORD = "lantern-5e7b"
export const NONCE = "a41f90c3d27b6e58" // the server's one-time value for the Digest examples (a real server picks it at random)
export const CNONCE = "9c3e51a7" // the client's own one-time value

// ---- MD5 (RFC 1321). Digest still allows it "for backward compatibility", so the lesson can show it next to SHA-256 ----
const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)
export function md5(msg: Bytes): Bytes {
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 0; i < 8; i++) bytes.push(i < 4 ? (bits >>> (8 * i)) & 255 : 0) // length in bits, little-endian (below 2^32 here)
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476
  for (let off = 0; off < bytes.length; off += 64) {
    const M = Array.from({ length: 16 }, (_, i) => (bytes[off + 4 * i] | (bytes[off + 4 * i + 1] << 8) | (bytes[off + 4 * i + 2] << 16) | (bytes[off + 4 * i + 3] << 24)) >>> 0)
    let A = a0, B = b0, C = c0, D = d0
    for (let i = 0; i < 64; i++) {
      let F: number, g: number
      if (i < 16) { F = (B & C) | (~B & D); g = i }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16 }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16 }
      else { F = C ^ (B | ~D); g = (7 * i) % 16 }
      F = (F + A + MD5_K[i] + M[g]) >>> 0
      A = D; D = C; C = B
      const s = MD5_S[(i >> 4) * 4 + (i % 4)]
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0
  }
  return [a0, b0, c0, d0].flatMap((w) => [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255])
}

// ---- The framework: challenges and how to read them (RFC 9110 sections 11.2 to 11.6) ----------------------------------
export type Challenge = { scheme: string; params: Record<string, string>; token68: string | null }
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+/
const TOKEN68 = /^[A-Za-z0-9\-._~+/]+=*$/

/** The text of a quoted-string without its quotes and backslashes. A token is returned as it is. */
export function unquote(v: string): string {
  if (v.length >= 2 && v[0] === '"' && v.endsWith('"')) return v.slice(1, -1).replace(/\\(.)/g, "$1")
  return v
}
/** Split at the commas that are not inside a quoted string. Returns null when a quote is never closed. */
export function splitList(s: string): string[] | null {
  const out: string[] = []
  let cur = "", inQ = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inQ) {
      cur += c
      if (c === "\\" && i + 1 < s.length) cur += s[++i]
      else if (c === '"') inQ = false
    } else if (c === '"') { inQ = true; cur += c }
    else if (c === ",") { out.push(cur); cur = "" }
    else cur += c
  }
  if (inQ) return null
  out.push(cur)
  return out.map((x) => x.trim()).filter((x) => x !== "")
}
/** Read a WWW-Authenticate value (one or many challenges) into a list. null when it is malformed. */
export function parseChallenges(header: string): Challenge[] | null {
  const pieces = splitList(header)
  if (!pieces) return null
  const out: Challenge[] = []
  const addParam = (c: Challenge, text: string): boolean => {
    const m = TOKEN.exec(text)
    const eq = m && /^\s*=\s*([\s\S]*)$/.exec(text.slice(m[0].length))
    if (!m || !eq || eq[1] === "") return false
    const name = m[0].toLowerCase()
    if (name in c.params) return false // a name may appear once per challenge
    c.params[name] = unquote(eq[1])
    return true
  }
  for (const piece of pieces) {
    const m = TOKEN.exec(piece)
    if (!m) return null
    const rest = piece.slice(m[0].length)
    if (/^\s*=/.test(rest)) { // name=value: a parameter of the challenge before it
      if (out.length === 0 || !addParam(out[out.length - 1], piece)) return null
    } else { // a new challenge: the scheme, then maybe a first parameter or a token68
      const c: Challenge = { scheme: m[0], params: {}, token68: null }
      const tail = rest.trim()
      if (tail !== "") {
        if (/^\s/.test(rest) === false) return null
        if (!addParam(c, tail)) { if (!TOKEN68.test(tail)) return null; c.token68 = tail }
      }
      out.push(c)
    }
  }
  return out
}
export const quote = (v: string) => `"${v.replace(/[\\"]/g, "\\$&")}"`
export type Param = [name: string, value: string, raw?: boolean]
/** Write a challenge or credentials: values are quoted unless marked raw (a token, as RFC 7616 wants for nc and qop). */
export const format = (scheme: string, params: Param[]): string => scheme + (params.length ? " " : "") + params.map(([n, v, raw]) => `${n}=${raw ? v : quote(v)}`).join(", ")
export const basicChallenge = (realm = SITE): string => format("Basic", [["realm", realm], ["charset", "UTF-8"]])

// ---- The first exchange: what the server says to alice (Part 1 figure) ---------------------------------------------------
export const DIGEST_CHALLENGE = format("Digest", [["realm", SITE], ["qop", "auth"], ["algorithm", "SHA-256", true], ["nonce", NONCE]])
export type Sent = "nothing" | "wrong" | "right"
export type Path = "/reports" | "/admin"
export type Exchange = { request: string[]; status: string; response: string[]; says: string }
export function exchange(sent: Sent, path: Path): Exchange {
  const request = [`GET ${path} HTTP/1.1`, `Host: ${SITE}`]
  if (sent !== "nothing") request.push(`Authorization: ${basicHeader(USER, sent === "right" ? PASSWORD : "guess")}`)
  const challenged = ["WWW-Authenticate: " + DIGEST_CHALLENGE, "WWW-Authenticate: " + basicChallenge()]
  if (sent === "nothing") return { request, status: "401 Unauthorized", response: challenged, says: "No credentials. The server must answer 401 and say which schemes it accepts." }
  if (sent === "wrong") return { request, status: "401 Unauthorized", response: challenged, says: "The password does not match, so the server challenges again. The same words for a wrong user and a wrong password." }
  if (path === "/admin") return { request, status: "403 Forbidden", response: [], says: "The server knows this is alice and she is not an admin. A new challenge would not help, so it answers 403." }
  return { request, status: "200 OK", response: [], says: "Right password, and alice may read her reports." }
}

// ---- Digest (RFC 7616) ----------------------------------------------------------------------------------------------
export type Alg = "MD5" | "SHA-256"
export const hashHex = (alg: Alg, text: string): string => toHex(alg === "MD5" ? md5(fromText(text)) : sha256(fromText(text)))
export const ha1 = (alg: Alg, user: string, realm: string, password: string): string => hashHex(alg, `${user}:${realm}:${password}`)
export const ha2 = (alg: Alg, method: string, uri: string): string => hashHex(alg, `${method}:${uri}`)
/** The response for qop=auth: H(HA1:nonce:nc:cnonce:qop:HA2). */
export const digestResponse = (alg: Alg, h1: string, nonce: string, nc: string, cnonce: string, qop: string, h2: string): string => hashHex(alg, `${h1}:${nonce}:${nc}:${cnonce}:${qop}:${h2}`)
export const userHash = (alg: Alg, user: string, realm: string): string => hashHex(alg, `${user}:${realm}`)
export const ncText = (n: number): string => n.toString(16).padStart(8, "0")

export type DigestFields = { username: string; realm: string; uri: string; algorithm: Alg; nonce: string; nc: string; cnonce: string; qop: string; response: string }
export function digestFields(alg: Alg, o: { user?: string; realm?: string; password?: string; method?: string; uri?: string; nonce?: string; nc?: number; cnonce?: string; h1?: string }): DigestFields {
  const user = o.user ?? USER, realm = o.realm ?? SITE, uri = o.uri ?? "/reports", nonce = o.nonce ?? NONCE, cnonce = o.cnonce ?? CNONCE, nc = ncText(o.nc ?? 1)
  const h1 = o.h1 ?? ha1(alg, user, realm, o.password ?? PASSWORD)
  return { username: user, realm, uri, algorithm: alg, nonce, nc, cnonce, qop: "auth", response: digestResponse(alg, h1, nonce, nc, cnonce, "auth", ha2(alg, o.method ?? "GET", uri)) }
}
export const digestAuthorization = (f: DigestFields): string =>
  format("Digest", [["username", f.username], ["realm", f.realm], ["uri", f.uri], ["algorithm", f.algorithm, true], ["nonce", f.nonce], ["nc", f.nc, true], ["cnonce", f.cnonce], ["qop", f.qop, true], ["response", f.response]])

export type DigestVerdict = "200 OK" | "401 bad response" | "401 replay" | "401 stale nonce" | "401 unknown user"
/** A Digest server. It stores HA1 (never the password), remembers the nonces it issued and the highest nc it accepted for each. */
export function makeDigestServer(alg: Alg, users: Record<string, string>, realm = SITE) {
  const issued = new Set<string>()
  const last: Record<string, number> = {}
  return {
    challenge(nonce: string): string { issued.add(nonce); return format("Digest", [["realm", realm], ["qop", "auth"], ["algorithm", alg, true], ["nonce", nonce]]) },
    check(f: DigestFields, method = "GET"): DigestVerdict {
      if (!issued.has(f.nonce)) return "401 stale nonce" // the server did not issue it, or let it go: send a fresh challenge
      const n = /^[0-9a-f]{8}$/.test(f.nc) ? parseInt(f.nc, 16) : 0
      if (n === 0) return "401 bad response"
      if (n <= (last[f.nonce] ?? 0)) return "401 replay" // an nc is used once per nonce, in rising order
      const h1 = users[f.username]
      if (h1 === undefined) return "401 unknown user"
      const want = digestResponse(alg, h1, f.nonce, f.nc, f.cnonce, f.qop, ha2(alg, method, f.uri))
      if (!textEqual(want, f.response)) return "401 bad response"
      last[f.nonce] = n // counted only after a valid response, so a stranger cannot use up alice's counts
      return "200 OK"
    },
  }
}

/** Offline guessing from one copied Digest request (RFC 7616 section 5.10): the first word of the list whose response matches. */
export function guessFromCopy(alg: Alg, f: DigestFields, words: string[], method = "GET"): string | null {
  const h2 = ha2(alg, method, f.uri)
  return words.find((w) => digestResponse(alg, ha1(alg, f.username, f.realm, w), f.nonce, f.nc, f.cnonce, f.qop, h2) === f.response) ?? null
}
export const WORDLIST = ["password", "letmein", "qwerty123", "sunshine1", "tulip2024", "dragon"]

// ---- Bearer (RFC 6750) -----------------------------------------------------------------------------------------------
export const NOW = 1000 // the server's clock
export const TOKENS: Record<string, { scope: string; exp: number }> = {
  "t-9c1e": { scope: "read", exp: 2000 },
  "t-31d0": { scope: "read write", exp: 500 }, // already expired at NOW
}
export const bearerChallenge = (extra: Param[] = []): string => format("Bearer", [["realm", SITE], ...extra])
export type Reply = { status: number; www: string | null; why: string }
/** What the resource server answers. header is the Authorization value, query the access_token in the URL (or null). */
export function bearerReply(header: string | null, query: string | null, need: string, o: { acceptQuery?: boolean; tokens?: Record<string, { scope: string; exp: number }>; lookup?: (t: string) => string } = {}): Reply {
  const tokens = o.tokens ?? TOKENS, look = o.lookup ?? ((t: string) => t)
  const m = header === null ? null : /^bearer +([A-Za-z0-9\-._~+/]+=*)$/i.exec(header)
  if (header !== null && !m) return { status: 401, www: bearerChallenge(), why: "Authorization is not a Bearer header" } // another scheme: say what is accepted, no error code
  if (m && query !== null) return { status: 400, www: bearerChallenge([["error", "invalid_request"]]), why: "two methods in one request" }
  if (query !== null && !o.acceptQuery) return { status: 400, www: bearerChallenge([["error", "invalid_request"]]), why: "a token in the URL is refused" }
  const token = m ? m[1] : query
  if (token === null) return { status: 401, www: bearerChallenge(), why: "no credentials, so no error code" } // RFC 6750 section 3.1
  const rec = tokens[look(token)]
  if (!rec) return { status: 401, www: bearerChallenge([["error", "invalid_token"]]), why: "unknown token" }
  if (rec.exp <= NOW) return { status: 401, www: bearerChallenge([["error", "invalid_token"], ["error_description", "The access token expired"]]), why: "expired" }
  if (!rec.scope.split(" ").includes(need)) return { status: 403, www: bearerChallenge([["error", "insufficient_scope"], ["scope", need]]), why: "scope missing" }
  return { status: 200, www: null, why: "ok" }
}

// ---- The break-it lab: what each way of sending alice's credentials gives an attacker ---------------------------------------------------------
export type Scheme = "basicHttp" | "basicTls" | "digestHttp" | "bearerHeader" | "bearerUrl"
export const SCHEMES: { id: Scheme; name: string }[] = [
  { id: "basicHttp", name: "Basic over plain HTTP" },
  { id: "basicTls", name: "Basic over HTTPS" },
  { id: "digestHttp", name: "Digest (SHA-256) over plain HTTP" },
  { id: "bearerHeader", name: "Bearer in the Authorization header, over HTTPS" },
  { id: "bearerUrl", name: "Bearer in the URL, over HTTPS" },
]
export type Move = "copy" | "store" | "log"
export const MOVES: { id: Move; name: string; says: string }[] = [
  { id: "copy", name: "Copy one request from the network and send it again", says: "An attacker on the same network records alice's request and sends the same bytes later." },
  { id: "store", name: "Read the server's stored data", says: "A stolen database backup. Each server stores what its scheme allows: a salted hash of the password for Basic (slow on a real server), HA1 for Digest, a hash of the token for Bearer." },
  { id: "log", name: "Read the server's access log", says: "A log file leaves the building. It holds the request line of every request, which includes the query part of the URL, but not the Authorization header." },
]
const SALT = "s-71d2"
const slowHash = (pw: string) => toHex(sha256(fromText(SALT + "|" + pw))) // a stand-in for the salted slow hash of the password-login lesson
const sha = (t: string) => toHex(sha256(fromText(t)))
const basicStored = slowHash(PASSWORD)
const basicCheck = (header: string | null) => {
  const m = header && /^Basic (.+)$/.exec(header)
  if (!m) return false
  const text = atob(m[1]) // ASCII only here
  const i = text.indexOf(":")
  return i > 0 && text.slice(0, i) === USER && textEqual(slowHash(text.slice(i + 1)), basicStored)
}
const bearerTable = Object.fromEntries(Object.entries(TOKENS).map(([t, r]) => [sha(t), r])) // the server keeps only hashes of tokens
const GOOD = "t-9c1e"

export function lab(scheme: Scheme, move: Move): { seen: string; won: boolean; why: string } {
  const tls = scheme === "basicTls" || scheme === "bearerHeader" || scheme === "bearerUrl"
  if (move === "copy") {
    if (tls) return { seen: "(only encrypted bytes)", won: false, why: "TLS hides the headers, the path and the query. The attacker holds bytes that mean nothing to her." }
    if (scheme === "basicHttp") {
      const h = basicHeader(USER, PASSWORD)
      return { seen: `Authorization: ${h}`, won: basicCheck(h), why: `The same header logs in again, and decoding it gives ${atob(h.slice(6))}. Basic over plain HTTP gives away the password itself.` }
    }
    const server = makeDigestServer("SHA-256", { [USER]: ha1("SHA-256", USER, SITE, PASSWORD) })
    server.challenge(NONCE)
    const f = digestFields("SHA-256", {})
    const first = server.check(f), again = server.check(f)
    return { seen: `Authorization: ${digestAuthorization(f).slice(0, 60)} ...`, won: again === "200 OK", why: `alice's request was ${first}. Sent again, the server answers ${again}, because the count nc=${f.nc} was used. The password is not in the copy, but the copy lets her test guesses offline.` }
  }
  if (move === "store") {
    if (scheme === "basicHttp" || scheme === "basicTls") {
      const won = basicCheck(basicHeader(USER, basicStored))
      return { seen: `alice: ${basicStored.slice(0, 24)}...`, won, why: "She holds a salted hash (a slow one on a real server). Sending the hash as the password fails, because the server hashes what it receives. She must guess passwords, paying for one hash per guess." }
    }
    if (scheme === "digestHttp") {
      const h1 = ha1("SHA-256", USER, SITE, PASSWORD) // what the stolen file holds
      const server = makeDigestServer("SHA-256", { [USER]: h1 })
      server.challenge("n-attacker")
      const v = server.check(digestFields("SHA-256", { h1, nonce: "n-attacker", cnonce: "00ff00ff" }))
      return { seen: `alice: ${h1.slice(0, 24)}...`, won: v === "200 OK", why: `HA1 is all the response needs, so she computes a valid response with a nonce of the server's own and gets ${v}. She never learns the password. The server must keep HA1, so the file is as good as the passwords.` }
    }
    const hashed = sha(GOOD)
    const r = bearerReply(`Bearer ${hashed}`, null, "read", { tokens: bearerTable, lookup: sha })
    return { seen: `token hash: ${hashed.slice(0, 24)}...`, won: r.status === 200, why: `The server keeps a hash of each token. Sent as a token, the hash is hashed again and found nowhere, so the answer is ${r.status}. A token is long and random, so she cannot guess it from the hash.` }
  }
  // log
  if (scheme === "bearerUrl") {
    const line = `GET /files?access_token=${GOOD} HTTP/1.1`
    const r = bearerReply(null, GOOD, "read", { acceptQuery: true })
    return { seen: line, won: r.status === 200, why: `The token sits in the request line, so every log keeps it, as do the browser history and the Referer of the next click. A server that accepts it answers ${r.status} to whoever reads the log. A safe server refuses the query form with 400.` }
  }
  const line = scheme === "digestHttp" || scheme === "basicHttp" || scheme === "basicTls" ? `${USER} "GET /reports HTTP/1.1" 200` : '- "GET /files HTTP/1.1" 200'
  return { seen: line, won: false, why: "The usual log formats record the request line and the user name, not the Authorization header, so the secret is not in the file." }
}

// The header the framework listing reads (two schemes, a comma inside a quoted realm).
export const OFFER = 'Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8"'
