// A Clear Key license server with a gate in front: check the ticket, read the request, check the ticket covers the key, answer with a JWK Set.
import { createHmac, timingSafeEqual } from "node:crypto"

const SECRET = "lighthouse-demo-secret" // shared by the film service's backend, which mints tickets, and this server, which checks them
const KID = "7c745cac571cf7d74128e25c83c9a84e" // made up for this course
const KEYS: Record<string, string> = { [KID]: "8a2f2a112c8b2bb32350df1dc6e93ae1" } // key ID -> content key
const OTHER = "c3a1f07e92b64d58a0e7314b9d26c8f5" // another film's key ID, which this server does not know
const NOW = 1798000010 // the server's clock, in seconds, fixed so every run prints the same

const b64url = (hex: string) => Buffer.from(hex, "hex").toString("base64url") // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
const unb64url = (text: string): Buffer | null => {
  const raw = Buffer.from(text, "base64url")
  return /^[A-Za-z0-9_-]*$/.test(text) && raw.toString("base64url") === text ? raw : null // @note Encoding the result must give the text back: that refuses padding, junk and spare bits.
}

// @step ticket
const mac = (payload: string) => createHmac("sha256", SECRET).update(payload).digest("hex") // @note HMAC-SHA-256 over the text of the claims. Only the backend and this server know the secret.
const mint = (user: string, kid: string, device: string, exp: number, jti: string) => {
  const payload = [user, kid, device, exp, jti].join("|") // @note The claims: who, which film (by its key ID), which device, when it ends, and a unique ticket ID.
  return `${payload}.${mac(payload)}`
}

function verify(token: string, now: number): { kid: string } | string {
  const dot = token.lastIndexOf(".")
  const claims = token.slice(0, dot).split("|")
  if (dot < 0 || claims.length !== 5 || !/^\d+$/.test(claims[3])) return "bad token"
  const want = Buffer.from(mac(token.slice(0, dot)))
  const got = Buffer.from(token.slice(dot + 1))
  if (want.length !== got.length || !timingSafeEqual(want, got)) return "bad signature" // @note Constant-time comparison, after a length check because it needs equal lengths.
  if (now >= Number(claims[3])) return "token expired" // @note The ticket is good for the seconds before exp. At exp it is already over.
  return { kid: claims[1] }
}
// @end

// @step request
function parseRequest(text: string): string[] | string {
  let req: { kids?: unknown; type?: unknown }
  try {
    req = JSON.parse(text)
  } catch {
    return "bad-json"
  }
  if (typeof req !== "object" || req === null || !Array.isArray(req.kids) || req.kids.length === 0 || !req.kids.every((k) => typeof k === "string") || typeof req.type !== "string") return "bad-shape" // @note "kids" must be a non-empty list of strings and "type" a string.
  if (req.type !== "temporary" && req.type !== "persistent-license") return "bad-type"
  const kids: string[] = []
  for (const k of req.kids as string[]) {
    const raw = unb64url(k)
    if (raw === null || raw.length !== 16) return "bad-kid" // @note A key ID is exactly 16 bytes, written in base64url without padding.
    kids.push(raw.toString("hex"))
  }
  return kids
}
// @end

// @step license
function serve(token: string, text: string, now: number): [number, string] {
  const ticket = verify(token, now)
  if (typeof ticket === "string") return [401, ticket] // @note Ticket first: a request without a good ticket is not even read.
  const kids = parseRequest(text)
  if (typeof kids === "string") return [400, kids]
  if (kids.some((k) => k !== ticket.kid)) return [403, "token does not cover this key ID"] // @note The ticket names one film's key ID. Asking for any other key is refused, even a known one.
  if (!kids.every((k) => k in KEYS)) return [404, "unknown-kid"]
  const keys = kids.map((k) => ({ kty: "oct", k: b64url(KEYS[k]), kid: b64url(k) })) // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
  return [200, JSON.stringify({ keys, type: JSON.parse(text).type })]
}
// @end

// @step show
const ask = (kids: string[], type = "temporary") => JSON.stringify({ kids: kids.map(b64url), type })
const good = mint("alice", KID, "alice-phone", NOW + 300, "tok-0001")
console.log("ticket", good)
console.log("request", ask([KID]))
const [status, license] = serve(good, ask([KID]), NOW)
console.log(status, license)
console.log("key back", unb64url(JSON.parse(license).keys[0].k)!.toString("hex"))
const cases: [string, string, string, number][] = [
  ["no ticket", "", ask([KID]), NOW],
  ["edited ticket", good.replace("alice-phone", "mallory-pc"), ask([KID]), NOW],
  ["expired ticket", good, ask([KID]), NOW + 300],
  ["ticket for another film", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0002"), ask([KID]), NOW],
  ["two keys on one ticket", good, ask([KID, OTHER]), NOW],
  ["ticket for an unknown key", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0003"), ask([OTHER]), NOW],
  ["bad json", good, "{", NOW],
  ["wrong session type", good, ask([KID], "forever"), NOW],
  ["key ID in hex", good, JSON.stringify({ kids: [KID], type: "temporary" }), NOW],
  ["no key IDs", good, '{"kids":[],"type":"temporary"}', NOW],
]
for (const [label, token, text, now] of cases) console.log(`refused ${label}: ${serve(token, text, now).join(" ")}`)
// @end
