// The practical pattern: short-lived signed access tokens (Ed25519, with a kid), and opaque refresh tokens kept only as hashes.
import { createHash, createHmac, createPrivateKey, createPublicKey, sign, verify as edVerify } from "node:crypto"

const ISSUER = "https://auth.example.test"
const AUDIENCE = "shop-api"
const LEEWAY = 30

const b64e = (data: Buffer): string => data.toString("base64url")
function b64d(text: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null
  const data = Buffer.from(text, "base64url")
  return b64e(data) === text ? data : null
}
function readObject(part: string): Record<string, unknown> | null {
  const data = b64d(part)
  if (data === null) return null
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data))
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// @step keys
// The issuer's private seeds are RFC 8032 section 7.1 tests 1 and 2. Real keys come from a random generator and stay on the issuer.
const SEEDS: Record<string, string> = {
  k1: "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
  k2: "4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb",
}
// What a server that checks tokens holds: public keys only, by key id. k2 signs now. k1 is retired but still listed, until its last token has expired.
const KEY_SET = new Map<string, string>([
  ["k1", "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"], // @note A fixed list inside our own code. The kid picks an entry from it. It is never a file name, a URL or a database query.
  ["k2", "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c"],
])

// Node reads raw Ed25519 keys through these fixed DER prefixes.
const privateKey = (seedHex: string) => createPrivateKey({ key: Buffer.from("302e020100300506032b657004220420" + seedHex, "hex"), format: "der", type: "pkcs8" })
const publicKey = (pubHex: string) => createPublicKey({ key: Buffer.from("302a300506032b6570032100" + pubHex, "hex"), format: "der", type: "spki" })

function issue(kid: string, header?: string, payload?: string): string {
  header ??= `{"alg":"EdDSA","kid":"${kid}","typ":"at+jwt"}` // @note typ at+jwt says this is an access token (RFC 9068). An ID token from the same issuer would carry a different typ.
  payload ??= `{"iss":"https://auth.example.test","sub":"alice","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-${kid}"}`
  const signingInput = b64e(Buffer.from(header)) + "." + b64e(Buffer.from(payload))
  const signature = sign(null, Buffer.from(signingInput), privateKey(SEEDS[kid])) // @note Ed25519 needs no hash choice and no random nonce. The same input always gives the same 64 bytes.
  return signingInput + "." + b64e(signature)
}
// @end

function verify(token: string, now: number, keySet: Map<string, string>): string {
  // @step verify
  const parts = token.split(".")
  if (parts.length !== 3) return "rejected: malformed"
  const header = readObject(parts[0])
  const signature = b64d(parts[2])
  if (header === null || signature === null) return "rejected: malformed"
  if (header.alg !== "EdDSA") return "rejected: algorithm" // @note The algorithm is fixed by our key set, which holds only Ed25519 keys. A header that asks for HS256 or none is refused before any key is touched.
  if (header.typ !== "at+jwt") return "rejected: wrong type" // @note A signed ID token, or a token for another purpose, is refused here even though the issuer signed it.
  const pub = typeof header.kid === "string" ? keySet.get(header.kid) : undefined // @note A lookup in a fixed set. A kid we do not know is a rejection, never a reason to fetch anything.
  if (pub === undefined) return "rejected: unknown key"
  if (!edVerify(null, Buffer.from(parts[0] + "." + parts[1]), publicKey(pub), signature)) return "rejected: bad signature" // @note Returns false on any mismatch, including a signature of the wrong length.
  const claims = readObject(parts[1])
  if (claims === null) return "rejected: malformed"
  const exp = claims.exp
  if (typeof exp !== "number" || !Number.isInteger(exp)) return "rejected: bad exp"
  if (now >= exp + LEEWAY) return "rejected: expired" // @note A short life is the revocation plan for access tokens: this one is good for 900 seconds.
  if (claims.iss !== ISSUER) return "rejected: wrong issuer"
  if (claims.aud !== AUDIENCE) return "rejected: wrong audience"
  return `accepted sub=${claims.sub}`
  // @end
}

// @step refresh
const store = new Map<string, { family: number; used: boolean }>() // sha256 of a refresh token -> its record. The tokens themselves are never stored.
const revoked = new Set<number>() // families of tokens that must stop working
let issued = 0
const sha256 = (text: string) => createHash("sha256").update(text).digest()

function newRefresh(family: number): string {
  issued++
  const token = b64e(sha256(`demo refresh token ${issued}`)) // @note Fixed here so the output repeats. A real server fills 32 bytes from the operating system's random generator (crypto.randomBytes).
  store.set(sha256(token).toString("hex"), { family, used: false }) // @note A plain SHA-256 is enough for a value with 256 bits of randomness: there is nothing to guess, so no salt or slow hash is needed. A stolen table cannot be turned back into tokens.
  return token
}

function rotate(token: string): [string, string | null] {
  const record = store.get(sha256(token).toString("hex"))
  if (record === undefined) return ["rejected: unknown token", null]
  if (revoked.has(record.family)) return ["rejected: family revoked", null]
  if (record.used) { // @note A token that was already exchanged is being shown again. The honest client holds the newer one, so someone has a copy. Cancel the whole family.
    revoked.add(record.family)
    return ["rejected: reuse detected, family revoked", null]
  }
  record.used = true // @note In a real database this is one atomic update (set used where used is false), or two requests at once could both win.
  const next = newRefresh(record.family)
  return [`accepted, token ${issued} issued`, next]
}
// @end

// @step demo
const NOW = 1700000300
const t2 = issue("k2")
const t1 = issue("k1")
console.log("access k2          :", verify(t2, NOW, KEY_SET))
console.log("access k1          :", verify(t1, NOW, KEY_SET)) // @note Tokens signed with the old key keep working while it stays in the set.
console.log("k1 removed         :", verify(t1, NOW, new Map([["k2", KEY_SET.get("k2")!]]))) // @note After rotation is finished, the old key leaves the set and its tokens stop working.

// What someone who knows our public key could send. None of it gets in.
const confused = b64e(Buffer.from('{"alg":"HS256","kid":"k2","typ":"at+jwt"}')) + "." + t2.split(".")[1]
const mac = createHmac("sha256", Buffer.from(KEY_SET.get("k2")!, "hex")).update(confused).digest() // @note The public key is public, so anyone can use its bytes as an HMAC secret. A server that lets the header choose HS256 would accept this.
console.log("alg HS256 + pubkey :", verify(confused + "." + b64e(mac), NOW, KEY_SET))
console.log("alg none           :", verify(b64e(Buffer.from('{"alg":"none","kid":"k2","typ":"at+jwt"}')) + "." + t2.split(".")[1] + ".", NOW, KEY_SET))
console.log("kid ../../etc      :", verify(issue("k2", '{"alg":"EdDSA","kid":"../../etc","typ":"at+jwt"}'), NOW, KEY_SET))
console.log("id token           :", verify(issue("k2", '{"alg":"EdDSA","kid":"k2","typ":"id+jwt"}'), NOW, KEY_SET))
const [h2, , s2] = t2.split(".")
const edited = h2 + "." + b64e(Buffer.from('{"iss":"https://auth.example.test","sub":"root","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-k2"}')) + "." + s2
console.log("edited sub         :", verify(edited, NOW, KEY_SET))
console.log("expired            :", verify(t2, NOW + 700, KEY_SET))

const r1 = newRefresh(1)
console.log("login              : token 1 issued, store holds", store.size, "record")
console.log("store key 1        :", sha256(r1).toString("hex"))
const [m1, r2] = rotate(r1)
console.log("rotate 1           :", m1)
const [m2, r3] = rotate(r2!)
console.log("rotate 2           :", m2)
console.log("replay 1           :", rotate(r1)[0]) // @note The attacker, or the honest client, shows token 1 again after it was exchanged.
console.log("rotate 3           :", rotate(r3!)[0]) // @note Token 3 was valid a moment ago. The family is revoked, so now the user has to sign in again.
console.log("random string      :", rotate("not-a-token")[0])
// @end
