// Numbers for "What authentication is": the proof picker, HTTP Basic (RFC 7617), challenge-response with HMAC, and the break-it lab.
// Running example: alice at example.com. HMAC comes from lib/hmac.ts (RFC 2104).
import { hmacSha256, toHex, fromText, sameTag } from "./hmac.ts"

export const SITE = "example.com"
export const USER = "alice"
export const SECRET = "lantern-5e7b" // alice's shared secret (her password, for Basic)
export const NONCES = ["n-7f3a9c", "n-2d81e4", "n-c05b17"] // challenges the server hands out, in order

// ---- Part 1: proofs, factors, attacks ------------------------------------------------------------
export type Kind = "know" | "have" | "are"
export type Attack = "phishing" | "stuffing" | "replay" | "theft"
export const ATTACKS: { id: Attack; name: string; says: string }[] = [
  { id: "phishing", name: "Phishing", says: "A fake site asks alice for her proof, and passes it to the real site at once." },
  { id: "stuffing", name: "Credential stuffing", says: "A list of passwords leaked from another site is tried on example.com." },
  { id: "replay", name: "Replay", says: "A login that was captured on the network is sent again later." },
  { id: "theft", name: "Theft of the remembered result", says: "The session cookie is stolen after alice has logged in." },
]
export type Proof = { id: string; name: string; kind: Kind; resists: Attack[]; note: string }
export const PROOFS: Proof[] = [
  { id: "password", name: "A password", kind: "know", resists: [], note: "She types it, so a fake site gets it, and a leak elsewhere gives it away if she reused it." },
  { id: "code", name: "A six-digit code from her phone", kind: "have", resists: ["stuffing", "replay"], note: "It differs per site and changes every 30 seconds, so old codes and leaked passwords do not help. A fake site can still ask for it and pass it on within those 30 seconds." },
  { id: "fingerprint", name: "A fingerprint that unlocks a key on her phone", kind: "are", resists: ["phishing", "stuffing", "replay"], note: "The fingerprint never leaves the phone. It only unlocks a key that signs a challenge for example.com, and a signature for a fake site is useless at the real one." },
  { id: "password2", name: "A second password", kind: "know", resists: [], note: "The same kind of proof as the first, with the same weaknesses." },
  { id: "question", name: "A security question (her first pet)", kind: "know", resists: [], note: "An answer is a password that others may know or guess from her profile." },
]

/** How many different kinds of proof were picked. Two of one kind are one factor. */
export const factors = (ids: string[]): Kind[] => [...new Set(PROOFS.filter((p) => ids.includes(p.id)).map((p) => p.kind))]

/** An attack is stopped when at least one picked proof resists it. With no proof picked, nothing is stopped. */
export const stopped = (ids: string[], a: Attack): boolean => PROOFS.some((p) => ids.includes(p.id) && p.resists.includes(a))

/** Authentication then authorization, as HTTP says it (RFC 9110, 15.5.2 and 15.5.4). */
export const statusFor = (authenticated: boolean, allowed: boolean): number => (!authenticated ? 401 : allowed ? 200 : 403)

// ---- Part 2: HTTP Basic (RFC 7617) -----------------------------------------------------------------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
export function base64(bytes: number[]): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=")
  }
  return out
}
export function unbase64(s: string): number[] | null {
  if (s.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return null
  const out: number[] = []
  for (let i = 0; i < s.length; i += 4) {
    const v = [...s.slice(i, i + 4)].map((c) => (c === "=" ? 0 : B64.indexOf(c)))
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3]
    out.push((n >> 16) & 255)
    if (s[i + 2] !== "=") out.push((n >> 8) & 255)
    if (s[i + 3] !== "=") out.push(n & 255)
  }
  return out
}
export const basicHeader = (user: string, password: string): string => "Basic " + base64(fromText(`${user}:${password}`))
/** Split on the FIRST colon: a user-id has none, a password may (RFC 7617, section 2). Null when the header is not valid Basic. */
export function parseBasic(header: string): [string, string] | null {
  const m = /^Basic ([^ ]+)$/i.exec(header)
  const raw = m && unbase64(m[1])
  if (!raw) return null
  const text = new TextDecoder().decode(new Uint8Array(raw))
  const i = text.indexOf(":")
  return i < 0 ? null : [text.slice(0, i), text.slice(i + 1)]
}
export const textEqual = (a: string, b: string) => sameTag(fromText(a), fromText(b))
/** A server with one account. Returns the status code. */
export function basicServer(header: string | null, user = USER, password = SECRET): number {
  const p = header ? parseBasic(header) : null
  if (!p) return 401
  return textEqual(p[0], user) && textEqual(p[1], password) ? 200 : 401
}

// ---- Part 3: challenge-response with HMAC -----------------------------------------------------------
export const challengeText = (user: string, nonce: string) => `${SITE}|${user}|${nonce}`
export const respond = (secret: string, user: string, nonce: string): string => toHex(hmacSha256(fromText(secret), fromText(challengeText(user, nonce))))
export type Verdict = "accepted" | "unknown challenge" | "already used" | "bad response"
/** Checks the nonce was issued and unused, then compares the answer in constant time. Does not change `used`: the caller records it. */
export function verify(secret: string, user: string, issued: string[], used: string[], nonce: string, response: string): Verdict {
  if (!issued.includes(nonce)) return "unknown challenge"
  if (used.includes(nonce)) return "already used"
  return textEqual(respond(secret, user, nonce), response) ? "accepted" : "bad response"
}
/** A server that remembers which nonces it issued and which are spent. */
export function makeServer(secret = SECRET, user = USER) {
  const issued: string[] = []
  const used: string[] = []
  let next = 0
  return {
    challenge: () => { const n = NONCES[next++]; issued.push(n); return n },
    login: (nonce: string, response: string): Verdict => {
      const v = verify(secret, user, issued, used, nonce, response)
      if (v === "accepted" || v === "bad response") if (issued.includes(nonce) && !used.includes(nonce)) used.push(nonce) // a nonce is spent on the first try
      return v
    },
  }
}

// ---- Part 4: the break-it lab ----------------------------------------------------------------------
export type Scheme = "basicHttp" | "basicHttps" | "challenge"
export const SCHEMES: { id: Scheme; name: string }[] = [
  { id: "basicHttp", name: "Basic over plain HTTP" },
  { id: "basicHttps", name: "Basic over HTTPS" },
  { id: "challenge", name: "Challenge-response over plain HTTP" },
]
export type Move = "read" | "replay" | "reuse"
export const MOVES: { id: Move; name: string; says: string }[] = [
  { id: "read", name: "Read the captured login", says: "The attacker copies one login off the network and looks at it." },
  { id: "replay", name: "Send the captured login again", says: "The attacker sends exactly the same bytes to example.com tomorrow." },
  { id: "reuse", name: "Use what was learned on another site", says: "The attacker types alice's password into other sites that she also uses." },
]
/** What the attacker captured, as text, and what each move achieves. Every verdict is computed from the real functions. */
export function lab(scheme: Scheme, move: Move): { seen: string; won: boolean; why: string } {
  if (scheme === "basicHttps") {
    return move === "read" ? { seen: "(encrypted bytes)", won: false, why: "TLS hides the header on the wire, so there is nothing to read." }
      : move === "replay" ? { seen: "(encrypted bytes)", won: false, why: "An attacker who cannot read the capture has no readable login to copy." }
        : { seen: "(encrypted bytes)", won: false, why: "Nothing was learned. The weak point moves to the server end: it still receives the real password on every request, and a fake site would too." }
  }
  if (scheme === "basicHttp") {
    const header = basicHeader(USER, SECRET)
    const read = parseBasic(header)!
    return move === "read" ? { seen: `Authorization: ${header}`, won: read[1] === SECRET, why: `Base64 is a way to write bytes as text, not a lock. It decodes to ${read[0]}:${read[1]}, the password in the clear.` }
      : move === "replay" ? { seen: `Authorization: ${header}`, won: basicServer(header) === 200, why: "The server cannot tell the copy from the original, so it answers 200." }
        : { seen: `Authorization: ${header}`, won: true, why: `The attacker now has ${read[1]}, and tries it on every other site where alice used it.` }
  }
  const srv = makeServer()
  const n = srv.challenge()
  const r = respond(SECRET, USER, n)
  srv.login(n, r)
  const seen = `nonce ${n}, response ${r.slice(0, 16)}...`
  const second = srv.login(n, r)
  return move === "read" ? { seen, won: false, why: "The response is a one-way mix of the secret and the nonce. The secret itself was never sent. (Caveat in the deeper box: a weak secret can be guessed offline from this.)" }
    : move === "replay" ? { seen, won: second === "accepted", why: `The nonce was spent by the real login, so the copy gets: ${second}.` }
      : { seen, won: false, why: "The capture contains no password to try anywhere else." }
}

/** Offline guessing: with a captured nonce and response, try every word of a list as the secret. */
export function guessOffline(nonce: string, response: string, words: string[]): string | null {
  return words.find((w) => respond(w, USER, nonce) === response) ?? null
}
export const WORDLIST = ["password", "letmein", "qwerty123", "sunshine1", "tulip2024", "dragon"]
