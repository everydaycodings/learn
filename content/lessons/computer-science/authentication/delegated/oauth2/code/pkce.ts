// PKCE (RFC 7636) in small pieces: make a verifier and its challenge, build the authorization URL, and a server that issues a code once and checks the verifier. Node built-ins only.
import { createHash, timingSafeEqual } from "node:crypto"

// @step verifier
const b64url = (b: number[]) => Buffer.from(b).toString("base64url") // @note Base64url: the usual base64 with "-" for "+", "_" for "/" and no "=" padding at the end.
const challengeOf = (verifier: string) => b64url(Array.from(createHash("sha256").update(verifier).digest())) // @note BASE64URL(SHA256(verifier)), method S256. The text is hashed as ASCII, not as the bytes it was made from.
const VERIFIER_BYTES = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]
const verifier = b64url(VERIFIER_BYTES) // @note 32 bytes make 43 characters, the shortest verifier RFC 7636 allows.
const challenge = challengeOf(verifier)
// @end

// @step url
const pct = (s: string) => encodeURIComponent(s) // @note Every value is percent-encoded, so the ":" and "/" inside redirect_uri cannot be mistaken for the URL's own.
function authorizeUrl(p: Record<string, string>): string {
  return "https://example.com/oauth/authorize?" + Object.entries(p).map(([k, v]) => `${k}=${pct(v)}`).join("&")
}
// @end

// @step server
type Grant = { client: string; redirect: string; challenge: string; used: boolean }
const grants = new Map<string, Grant>()
let counter = 0

function issueCode(client: string, redirect: string, challenge: string): string {
  const code = "c_" + ++counter // @note Pretend-random. A real code is unguessable and short-lived.
  grants.set(code, { client, redirect, challenge, used: false }) // @note Bound to the client, the redirect URI and the challenge.
  return code
}

function redeem(code: string, client: string, redirect: string, verifier: string): string {
  const g = grants.get(code)
  if (!g || g.used) return "invalid_grant" // @note Unknown, or already used: the same answer, so it tells a guesser nothing.
  if (client !== g.client || redirect !== g.redirect) return "invalid_grant"
  const want = Buffer.from(g.challenge), got = Buffer.from(challengeOf(verifier))
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier) || want.length !== got.length || !timingSafeEqual(want, got)) return "invalid_grant" // @note Length and alphabet first, then a comparison that does not stop at the first difference.
  g.used = true // @note Only after everything passed.
  return "ok"
}
// @end

// @step run
const REDIRECT = "https://printshop.example/callback"
console.log(`verifier          : ${verifier}`)
console.log(`challenge         : ${challenge}`)
console.log(`matches RFC 7636  : ${challenge === "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" ? "yes" : "no"}`)
console.log(`authorize url     : ${authorizeUrl({ response_type: "code", client_id: "printshop", redirect_uri: REDIRECT, scope: "photos:read photos:write", state: "af0ifjsldkj", code_challenge: challenge, code_challenge_method: "S256" })}`)
const fresh = () => issueCode("printshop", REDIRECT, challenge)
console.log(`right verifier    : ${redeem(fresh(), "printshop", REDIRECT, verifier)}`)
const used = fresh()
redeem(used, "printshop", REDIRECT, verifier)
console.log(`same code again   : ${redeem(used, "printshop", REDIRECT, verifier)}`)
console.log(`wrong verifier    : ${redeem(fresh(), "printshop", REDIRECT, b64url(VERIFIER_BYTES.map((x) => x ^ 1)))}`)
console.log(`no verifier       : ${redeem(fresh(), "printshop", REDIRECT, "")}`)
console.log(`too short         : ${redeem(fresh(), "printshop", REDIRECT, verifier.slice(1))}`)
console.log(`other redirect    : ${redeem(fresh(), "printshop", "https://printshop.example.evil.example/cb", verifier)}`)
console.log(`other client      : ${redeem(fresh(), "photobook", REDIRECT, verifier)}`)
console.log(`plain method      : ${redeem(issueCode("printshop", REDIRECT, verifier), "printshop", REDIRECT, verifier)}`)
// @end
