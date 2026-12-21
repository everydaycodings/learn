// A small passkey-style login with Ed25519 and node:crypto (built in, no packages).
// The seeds are the private keys of RFC 8032 section 7.1, tests 1 and 2, so the public keys can be checked against the RFC. Real keys are made inside the device from a random generator.
// This is the idea in about sixty lines, not the WebAuthn byte format. The webauthn listing does the real format.
import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto"

const ORIGINS = ["https://shop.example"] // the origins the server accepts: scheme, host and port, exact
const fromSeed = (hex: string) => createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(hex, "hex")]), format: "der", type: "pkcs8" })
const raw = (k: KeyObject) => createPublicKey(k).export({ type: "spki", format: "der" }).subarray(-32)
const fromRaw = (b: Buffer) => createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), b]), format: "der", type: "spki" })

// @step key
const ALICE = fromSeed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
const MALLORY = fromSeed("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb")
const DEVICE = new Map([["shop.example", ALICE]]) // @note The device keeps one key per site ID, and finds it by that ID alone. It has no key for sh0p.example, so it cannot sign for it.
const ACCOUNTS = new Map([["alice", raw(ALICE)]]) // @note The server stores only the public key. Nothing in this table can sign.
console.log("alice public     :", raw(ALICE).toString("hex"))
// @end

// @step challenge
const issued = new Map<string, { expires: number }>()
let count = 0

function issue(now: number): Buffer {
  count++
  const c = createHash("sha256").update(`challenge ${count}`).digest() // @note Fixed so every language prints the same. A real server uses 32 bytes from a secure random generator.
  issued.set(c.toString("hex"), { expires: now + 120 }) // @note Each challenge is stored with an expiry time. Taking it out of the map when it is used makes it single use.
  return c
}
// @end

// @step browser
function browserAllows(origin: string, rpId: string): boolean { // @note The browser, not the website, decides this. A page may only ask for its own domain, or a parent of it.
  const host = origin.replace(/^https:\/\//, "")
  return host === rpId || host.endsWith("." + rpId)
}

const signedMessage = (rpId: string, origin: string, challenge: Buffer) => Buffer.concat([Buffer.from(`${rpId}|${origin}|`), challenge]) // @note The origin is part of what is signed. The browser writes it, so the website cannot choose it.
// @end

// @step device
function deviceSign(origin: string, rpId: string, challenge: Buffer): Buffer | string {
  if (!browserAllows(origin, rpId)) return `browser refuses: ${rpId} does not fit ${origin}`
  const key = DEVICE.get(rpId)
  if (!key) return `device: no passkey for ${rpId}`
  return sign(null, signedMessage(rpId, origin, challenge), key)
}
// @end

// @step server
function serverCheck(user: string, origin: string, challenge: Buffer, signature: Buffer, now: number): string {
  const record = issued.get(challenge.toString("hex"))
  issued.delete(challenge.toString("hex")) // @note Delete the challenge whatever happens next, so a failed try cannot be repeated with the same one.
  if (!record) return "rejected: unknown or used challenge"
  if (now >= record.expires) return "rejected: challenge expired"
  if (!ORIGINS.includes(origin)) return "rejected: origin not allowed" // @note An exact match against a list, never "starts with" or "contains".
  const good = verify(null, signedMessage("shop.example", origin, challenge), fromRaw(ACCOUNTS.get(user)!), signature) // @note The server rebuilds the message from its own site ID, the origin it received and the challenge it issued.
  return good ? "accepted" : "rejected: bad signature"
}
// @end

// @step cases
const show = (name: string, text: string) => console.log(`${name.padEnd(17)}: ${text}`)
const asText = (r: Buffer | string) => (typeof r === "string" ? r : r.toString("hex"))

let c = issue(0)
const sig = deviceSign("https://shop.example", "shop.example", c) as Buffer
show("genuine login", serverCheck("alice", "https://shop.example", c, sig, 1))
show("signature", asText(sig))
show("replayed login", serverCheck("alice", "https://shop.example", c, sig, 2))
show("lookalike page", asText(deviceSign("https://sh0p.example", "sh0p.example", issue(0))))
show("lookalike as shop", asText(deviceSign("https://sh0p.example", "shop.example", issue(0))))
c = issue(0)
const fakeSig = sign(null, signedMessage("shop.example", "https://sh0p.example", c), ALICE)
show("origin rewritten", serverCheck("alice", "https://shop.example", c, fakeSig, 1))
c = issue(0)
show("other user's key", serverCheck("alice", "https://shop.example", c, sign(null, signedMessage("shop.example", "https://shop.example", c), MALLORY), 1))
c = issue(0)
show("answered late", serverCheck("alice", "https://shop.example", c, deviceSign("https://shop.example", "shop.example", c) as Buffer, 121))
// @end
