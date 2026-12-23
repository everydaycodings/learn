// An ID token checked the way OpenID Connect Core 1.0 section 3.1.3.7 asks, with ES256 signatures from node:crypto.
// The keys are test keys: anyone can read the private ones here. A real provider keeps its private key in a vault and publishes only the public half.
import { createPrivateKey, createPublicKey, sign as nodeSign, verify as nodeVerify } from "node:crypto"

const ISSUER = "https://accounts.example.com"
const CLIENT = "printshop-web" // printshop's client_id at example.com
const NONCE = "n-0S6_WzA2Mjf3kQp9XvTg" // stored in alice's session before she was sent away
const NOW = 1700000100
const LEEWAY = 30 // seconds of clock difference we forgive
// Private test keys: d is the secret number (hex), x and y the public point (base64url). A key file holds all three.
const PRIVATE: Record<string, { d: string; x: string; y: string }> = {
  k1: { d: "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", x: "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", y: "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk" }, // RFC 6979 appendix A.2.5
  k2: { d: "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", x: "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", y: "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I" },
  mallory: { d: "1f2e3d4c5b6a79880716253443526170899a8b7c6d5e4f30211203948576a5b4", x: "1H5l7--Kx6K-RY4hMBk7Mr60WHV-IDd67XmU5XT71nQ", y: "prNsOg7tShxXgBz4Ahfgni1mJnX50AEfPUHwkni5DW0" },
}
type Jwk = { kid: string; x: string; y: string }
// What example.com publishes at its jwks_uri: public keys only, each with a key id.
const JWKS: Jwk[] = [{ kid: "k1", x: "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", y: "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk" }]

// @step encoding
const b64e = (data: Buffer | string) => Buffer.from(data).toString("base64url") // @note Base64url without padding, as JWS requires.
function b64d(text: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null // @note Refuse anything the encoder could not have written: padding, spaces, other characters.
  return Buffer.from(text, "base64url")
}
// @end

// @step sign
function sign(payload: string, key = "k1", header?: string): string {
  header ??= `{"alg":"ES256","kid":"${key === "mallory" ? "k1" : key}","typ":"JWT"}` // @note The kid in the header says which published key to use. Mallory writes k1 and hopes.
  const signingInput = `${b64e(header)}.${b64e(payload)}` // @note The signature covers these exact characters.
  const { d, x, y } = PRIVATE[key]
  const pem = createPrivateKey({ key: { kty: "EC", crv: "P-256", d: Buffer.from(d, "hex").toString("base64url"), x, y }, format: "jwk" })
  return `${signingInput}.${b64e(nodeSign("sha256", Buffer.from(signingInput), { key: pem, dsaEncoding: "ieee-p1363" }))}` // @note ieee-p1363 means the two numbers side by side, 32 bytes each, which is what JWS wants.
}
// @end

function signatureOk(signingInput: string, sig: Buffer, jwk: { x: string; y: string }): boolean {
  if (sig.length !== 64) return false
  try {
    const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, format: "jwk" }) // @note Refuses a point that is not on the curve.
    return nodeVerify("sha256", Buffer.from(signingInput), { key, dsaEncoding: "ieee-p1363" }, sig)
  } catch { return false }
}

function validate(token: string, jwks: Jwk[], nonce: string | null, now: number): string {
  // @step decode
  const parts = token.split(".")
  if (parts.length !== 3) return "rejected: malformed" // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
  let header: Record<string, unknown>, claims: Record<string, unknown>
  const sig = b64d(parts[2])
  try { header = JSON.parse(b64d(parts[0])!.toString()); claims = JSON.parse(b64d(parts[1])!.toString()) } catch { return "rejected: malformed" }
  if (typeof header !== "object" || header === null || typeof claims !== "object" || claims === null || !sig) return "rejected: malformed"
  // @end
  // @step signature
  if (header.alg !== "ES256") return "rejected: algorithm" // @note The relying party decides the algorithm, not the token. "none" and "HS256" are both refused.
  const key = jwks.find((k) => k.kid === header.kid) // @note Pick the key by its id. An id we do not know means no key, never a guess.
  if (!key) return "rejected: unknown key"
  if (!signatureOk(`${parts[0]}.${parts[1]}`, sig, key)) return "rejected: bad signature" // @note The signature is checked on the characters that arrived, with a key we fetched ourselves.
  // @end
  // @step claims
  if (claims.iss !== ISSUER) return "rejected: wrong issuer" // @note Exactly the issuer we asked. A token from another provider with a valid signature of its own still fails here.
  const aud: unknown[] = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!aud.length || aud.some((a) => a !== CLIENT) || (claims.azp ?? CLIENT) !== CLIENT) return "rejected: wrong audience" // @note The token must be made for this app and no one else. A token for another app is real, but not for us.
  if (!Number.isInteger(claims.exp) || now >= claims.exp + LEEWAY) return "rejected: expired" // @note exp is the first second the token is no longer good.
  // @end
  // @step nonce
  if (nonce === null || claims.nonce !== nonce) return "rejected: nonce mismatch" // @note The nonce must be there and equal the one stored in this browser's session. A missing one never matches.
  return `accepted sub=${claims.sub}`
  // @end
}

const payload = (o: { iss?: string; sub?: string; aud?: string; nonce?: string } = {}) =>
  `{"iss":"${o.iss ?? ISSUER}","sub":"${o.sub ?? "248289761001"}","aud":"${o.aud ?? CLIENT}","exp":1700000600,"iat":1700000000,"auth_time":1699999950${o.nonce === "" ? "" : `,"nonce":"${o.nonce ?? NONCE}"`}}`

const token = sign(payload())
const p = token.split(".")
console.log(`header        : ${b64d(p[0])}`)
console.log(`payload       : ${b64d(p[1])}`)

// RFC 7515 appendix A.3: the published ES256 example and its key, checked by our code
const a3Input = "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
const a3Sig = b64d("DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q")!
const a3Key = { x: "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", y: "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0" }
console.log(`rfc 7515 A.3  : ${signatureOk(a3Input, a3Sig, a3Key) ? "ok" : "WRONG"}`) // @note The signature in the RFC's own example, checked by our code.

const show = (label: string, t: string, now = NOW) => console.log(`${label.padEnd(14)}: ${validate(t, JWKS, NONCE, now)}`)
show("genuine", token)
show("wrong key", sign(payload(), "mallory")) // @note Signed with Mallory's key but claiming to be k1.
show("edited sub", `${p[0]}.${b64e(payload({ sub: "1" }))}.${p[2]}`) // @note Someone changed the user and kept the old signature.
show("alg none", `${b64e('{"alg":"none","kid":"k1","typ":"JWT"}')}.${p[1]}.`) // @note A token that says it needs no signature at all.
show("alg HS256", sign(payload(), "k1", '{"alg":"HS256","kid":"k1","typ":"JWT"}'))
show("unknown kid", sign(payload(), "k2"))
show("wrong iss", sign(payload({ iss: "https://accounts.example.org" })))
show("other app", sign(payload({ aud: "photoprint-app" }))) // @note Signed by the right provider, for a different app.
show("expired", token, NOW + 700) // @note The same genuine token, 700 seconds later.
show("wrong nonce", sign(payload({ nonce: "n-an-old-one" })))
show("no nonce", sign(payload({ nonce: "" })))
