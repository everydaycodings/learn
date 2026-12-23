// An API that accepts Alice's bearer token: read the header, check the signature, then the expiry and the audience. Node built-ins only.
import { createHmac, timingSafeEqual } from "node:crypto"

const KEY = "example-api-signing-key-0123456789" // In production this comes from a secrets manager, never from source code.
const AUD = "api.example.com" // this API's own name
const NOW = 1700000000 // a fixed clock, passed in, so the output never changes
const b64 = (data: Buffer | string) => Buffer.from(data).toString("base64url")
const mac = (input: string) => createHmac("sha256", KEY).update(input).digest()

// @step header
function bearerOf(header: string | null): string | null {
  const m = /^Bearer +([A-Za-z0-9\-._~+/]+=*)$/i.exec(header ?? "") // @note RFC 6750: the word Bearer, one or more spaces, then token characters. The scheme name is not case sensitive.
  return m ? m[1] : null // @note No match means no usable token, so the caller answers 401 and asks for credentials.
}
// @end

// @step sign
function sign(header: string, payload: string): string {
  const input = `${b64(header)}.${b64(payload)}` // @note The signature covers these exact characters.
  return `${input}.${b64(mac(input))}`
}

function issue(aud: string, exp: string): string {
  const claims = `{"iss":"https://auth.example.com","sub":"alice","aud":"${aud}","scope":"read","iat":${NOW}${exp}}`
  return sign('{"alg":"HS256","typ":"JWT"}', claims)
}
// @end

// @step verify
function decode(part: string): Record<string, unknown> | null {
  const raw = Buffer.from(part, "base64url")
  if (b64(raw) !== part) return null // @note Strict: text that does not encode back to itself is refused. This also rejects padding and stray characters.
  try { const v: unknown = JSON.parse(raw.toString()); return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : null } catch { return null }
}

function verify(token: string, now: number): string {
  if (token === "") return "empty token" // @note An empty string is still a string. Say no before parsing anything.
  const parts = token.split(".")
  const header = parts.length === 3 ? decode(parts[0]) : null
  if (!header) return "malformed"
  if (header.alg !== "HS256") return "algorithm" // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
  const given = Buffer.from(parts[2], "base64url")
  const want = mac(`${parts[0]}.${parts[1]}`)
  if (b64(given) !== parts[2] || given.length !== want.length || !timingSafeEqual(given, want)) return "bad signature" // @note Constant time, and only after the lengths agree, because timingSafeEqual throws on different lengths.
  const claims = decode(parts[1]) // @note Only now is the payload trusted enough to read.
  if (!claims) return "malformed"
  if (!Number.isInteger(claims.exp)) return "bad exp" // @note Missing, text, a fraction or true all fail.
  if (now >= (claims.exp as number)) return "expired" // @note exp is the first second the token no longer works.
  if (claims.aud !== AUD) return "wrong audience" // @note A token made for another service must not work here, even with a real signature.
  return `ok sub=${claims.sub} scope=${claims.scope}`
}

function respond(token: string, now: number): string {
  const r = verify(token, now)
  return r.startsWith("ok ") ? `200 ${r.slice(3)}` : `401 invalid_token (logged: ${r})` // @note The client is told only invalid_token. The reason goes to the server log, so an attacker learns nothing about which check failed.
}

function handle(header: string | null, now: number): string {
  const token = bearerOf(header)
  return token === null ? "401 no credentials" : respond(token, now)
}
// @end

// @step demo
const show = (label: string, value: string) => console.log(`${label.padEnd(22)}: ${value}`)
const token = issue(AUD, `,"exp":${NOW + 900}`)
const [h, , s] = token.split(".")
show("token length", String(token.length))
show("genuine", handle(`Bearer ${token}`, NOW))
show("lower-case scheme", handle(`bearer ${token}`, NOW))
show("no header", handle(null, NOW))
show("wrong scheme", handle("Basic YWxpY2U6cGFzcw==", NOW))
show("empty token", respond("", NOW))
const admin = b64(`{"iss":"https://auth.example.com","sub":"alice","aud":"${AUD}","scope":"admin","iat":${NOW},"exp":${NOW + 900}}`)
show("scope edited", handle(`Bearer ${h}.${admin}.${s}`, NOW)) // @note Someone changed read to admin and kept the old signature.
show("alg none", handle(`Bearer ${b64('{"alg":"none","typ":"JWT"}')}.${admin}.`, NOW)) // @note A token that claims to need no signature at all.
show("899 seconds later", handle(`Bearer ${token}`, NOW + 899))
show("900 seconds later", handle(`Bearer ${token}`, NOW + 900)) // @note One second more and the same genuine token is refused.
show("other audience", handle(`Bearer ${issue("billing.example.com", `,"exp":${NOW + 900}`)}`, NOW)) // @note Signed with the right key, for a different service.
show("exp as text", handle(`Bearer ${issue(AUD, `,"exp":"${NOW + 900}"`)}`, NOW))
// @end
