// A whole sign-in in one process: a provider with discovery, signing keys and key rotation, and a relying party that checks everything.
// Then four attacks, printed failing. Both sides share one process so every step can be printed; a real provider is another server reached over https.
// ES256 from node:crypto. The keys are test keys: anyone can read the private ones here.
import { createPrivateKey, createPublicKey, sign as nodeSign, verify as nodeVerify } from "node:crypto"

const CLIENT = "printshop-web" // printshop's client_id at example.com
const NOW = 1700000100
const LEEWAY = 30 // seconds of clock difference we forgive
type Key = { d: string; x: string; y: string }
type Jwk = { kid: string; x: string; y: string }
// Private test keys: d is the secret number (hex), x and y the public point (base64url).
const KEYS: Record<string, Key> = {
  k1: { d: "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", x: "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", y: "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk" }, // RFC 6979 appendix A.2.5
  k2: { d: "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", x: "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", y: "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I" },
  o1: { d: "3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b", x: "1OlbxUJdwIsKjMUzuISEtK6LRzlLXav7lS3dDHC2TE0", y: "8HXnrvZEL_Ff3nh6AdrgziPvysOIqwYVrwi2ixkAelo" },
}
const b64e = (data: Buffer | string) => Buffer.from(data).toString("base64url")
const b64d = (text: string) => (/^[A-Za-z0-9_-]*$/.test(text) && text.length % 4 !== 1 ? Buffer.from(text, "base64url") : null)
const jwkOf = (kid: string): Jwk => ({ kid, x: KEYS[kid].x, y: KEYS[kid].y })

// @step provider
type Provider = { issuer: string; active: string; published: Jwk[] } // the key it signs with now, and the public keys at its jwks_uri
const example: Provider = { issuer: "https://accounts.example.com", active: "k1", published: [jwkOf("k1")] }
const other: Provider = { issuer: "https://login.other.example", active: "o1", published: [jwkOf("o1")] } // a second provider the app also trusts

const discovery = (p: Provider) => // @note The document at /.well-known/openid-configuration. Real ones list many more fields.
  `{"issuer":"${p.issuer}","authorization_endpoint":"${p.issuer}/authorize","token_endpoint":"${p.issuer}/token","jwks_uri":"${p.issuer}/jwks.json"}`

function rotate(p: Provider, kid: string) { // @note Rotation: publish the new key next to the old one, then start signing with it. The old key stays up until old tokens have expired.
  p.published.push(jwkOf(kid))
  p.active = kid
}

function idToken(p: Provider, aud: string, sub: string, email: string, nonce: string): string { // @note What the provider does after alice proves who she is: it signs a token for the app that asked, with the nonce the app sent.
  const header = `{"alg":"ES256","kid":"${p.active}","typ":"JWT"}`
  const payload = `{"iss":"${p.issuer}","sub":"${sub}","aud":"${aud}","exp":1700000600,"iat":1700000000,"auth_time":1699999950,"nonce":"${nonce}","email":"${email}"}`
  const input = `${b64e(header)}.${b64e(payload)}`
  const { d, x, y } = KEYS[p.active]
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", d: Buffer.from(d, "hex").toString("base64url"), x, y }, format: "jwk" })
  return `${input}.${b64e(nodeSign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }))}`
}
// @end

function signatureOk(input: string, sig: Buffer, jwk: Jwk): boolean {
  if (sig.length !== 64) return false
  try {
    const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, format: "jwk" })
    return nodeVerify("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }, sig)
  } catch { return false }
}

// The checks of the previous listing, in the same order. Returns "" and the claims, or the reason for refusing.
function validate(token: string, jwks: Jwk[], issuer: string, nonce: string, now: number): [string, Record<string, unknown>] {
  const parts = token.split(".")
  if (parts.length !== 3) return ["malformed", null]
  let header: Record<string, unknown>, claims: Record<string, unknown>
  const sig = b64d(parts[2])
  try { header = JSON.parse(b64d(parts[0])!.toString()); claims = JSON.parse(b64d(parts[1])!.toString()) } catch { return ["malformed", null] }
  if (typeof header !== "object" || header === null || typeof claims !== "object" || claims === null || !sig) return ["malformed", null]
  if (header.alg !== "ES256") return ["algorithm", null]
  const key = jwks.find((k) => k.kid === header.kid)
  if (!key) return ["unknown key", null]
  if (!signatureOk(`${parts[0]}.${parts[1]}`, sig, key)) return ["bad signature", null]
  if (claims.iss !== issuer) return ["wrong issuer", null]
  const aud: unknown[] = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!aud.length || aud.some((a) => a !== CLIENT) || (claims.azp ?? CLIENT) !== CLIENT) return ["wrong audience", null]
  if (!Number.isInteger(claims.exp) || now >= claims.exp + LEEWAY) return ["expired", null]
  if (claims.nonce !== nonce) return ["nonce mismatch", null]
  return ["", claims]
}

// ---- The relying party: printshop ----
type Account = { id: number; iss: string; sub: string; email: string }
const accounts: Account[] = []
const sessions: { state: string; nonce: string }[] = [] // one entry per sign-in in progress, kept on the server
const cache = new Map<string, Jwk[]>() // each provider's keys, fetched once
const NONCES = ["n-0S6_WzA2Mjf3kQp9XvTg", "n-Bq7LxT0dYv4Hs1mUe8Kc", "n-Zk3Wm9PaR2tN6yJf5DhQ", "n-Hs5Lc8VxB1gT4uQe7Nyr", "n-Pw2Jd6RmK9aY3zFt0XbEg", "n-Ue4Gt7CnA8oL1vSq5IkMw", "n-Rd9Fh2XjB6pV0cYa3TnLs"] // real ones are random, at least 128 bits
let started = 0

// @step relying-party
function begin(): { state: string; nonce: string } { // @note Alice clicks "Sign in with example.com". Printshop picks a state and a nonce, stores them in her session, and sends her to the provider with both.
  started++
  const s = { state: `st-${started}`, nonce: NONCES[started - 1] }
  sessions.push(s)
  return s
}

function callback(p: Provider, state: string, token: string, by: "email" | "iss+sub"): string {
  const at = sessions.findIndex((s) => s.state === state)
  if (at < 0) return "rejected: unknown state" // @note The state must be one this server issued, and it works once. A second use of the same callback finds nothing.
  const { nonce } = sessions.splice(at, 1)[0]
  let [why, claims] = validate(token, cache.get(p.issuer)!, p.issuer, nonce, NOW)
  let note = ""
  if (why === "unknown key") { // @note A key id we have never seen. The provider may have rotated, so fetch its key set again, once, and try again. Never loop.
    cache.set(p.issuer, [...p.published])
    note = `rejected: unknown key, refetched ${p.published.map((k) => k.kid).join(" ")}, `
    ;[why, claims] = validate(token, cache.get(p.issuer)!, p.issuer, nonce, NOW)
  }
  if (why) return note + "rejected: " + why
  const found = accounts.find((a) => (by === "email" ? a.email === claims.email : a.iss === claims.iss && a.sub === claims.sub)) // @note Who is this? "iss + sub" is the provider and its id for the person. An email is only text the provider put in the token.
  const account = found ?? (accounts.push({ id: accounts.length + 1, iss: claims.iss, sub: claims.sub, email: claims.email }), accounts[accounts.length - 1])
  return `${note}accepted sub=${claims.sub}, account ${account.id}`
}
// @end

const show = (label: string, text: string) => console.log(`${label.padEnd(15)}: ${text}`)

// Discovery: ask the address, check that the document names the same issuer, then fetch the keys it points to.
const doc = JSON.parse(discovery(example))
show("discovery", `issuer ${doc.issuer === example.issuer ? "matches" : "DIFFERS"}, jwks_uri ${doc.jwks_uri}`)
cache.set(example.issuer, [...example.published])
cache.set(other.issuer, [...other.published])
show("jwks cache", cache.get(example.issuer)!.map((k) => k.kid).join(" "))

let a = begin()
const first = idToken(example, CLIENT, "248289761001", "alice@example.com", a.nonce)
show("login 1", callback(example, a.state, first, "iss+sub"))
show("callback twice", callback(example, a.state, first, "iss+sub")) // @note The same callback sent again.

rotate(example, "k2")
show("rotated", `example.com signs with ${example.active} and publishes ${example.published.map((k) => k.kid).join(" ")}`)
a = begin()
show("login 2", callback(example, a.state, idToken(example, CLIENT, "248289761001", "alice@example.com", a.nonce), "iss+sub"))

a = begin()
show("other app", callback(example, a.state, idToken(example, "photoprint-app", "248289761001", "alice@example.com", a.nonce), "iss+sub")) // @note A real token from example.com, made for a different app.
a = begin()
show("replayed token", callback(example, a.state, first, "iss+sub")) // @note Login 1's genuine token, sent into a new sign-in. Its nonce is the old one.
a = begin()
const [h, p] = first.split(".")
show("unsigned token", callback(example, a.state, `${b64e(Buffer.from(h, "base64url").toString().replace("ES256", "none"))}.${p}.`, "iss+sub")) // @note The same token with alg changed to none and the signature removed.

// The account trap. Mallory has an account at the other provider, which lets him write any email he likes.
a = begin()
const m = idToken(other, CLIENT, "m-77", "alice@example.com", a.nonce)
show("by email", callback(other, a.state, m, "email") + " (account 1 is alice's)") // @note The token is genuine and valid. Matching on the email hands Mallory alice's account.
a = begin()
show("by iss + sub", callback(other, a.state, idToken(other, CLIENT, "m-77", "alice@example.com", a.nonce), "iss+sub")) // @note The pair (other provider, m-77) is not alice's pair. Mallory gets a new, empty account.
