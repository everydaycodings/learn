// A toy license exchange: a device certificate chained to a vendor, a signed request with a nonce, a server that seals the key
// for one device, and a CDM that checks and opens it. This is a toy of our own, not the Widevine format (which is not public).
// The keys come from fixed seeds and the demo values are made up, so every run prints the same bytes. Real keys are random.
import {
  createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, hkdfSync, sign, verify as edCheck, type KeyObject,
} from "node:crypto"

type Pair = { priv: KeyObject; pub: Buffer }
type Device = { id: Buffer; sign: Pair; enc: Pair; cert: Buffer }
type Reply = { data: Buffer | null; why: string }

const KEY_ID = Buffer.from("7c745cac571cf7d74128e25c83c9a84e", "hex")
const CONTENT_KEY = Buffer.from("8a2f2a112c8b2bb32350df1dc6e93ae1", "hex")
const IV = Buffer.from("f0e1d2c3b4a59687", "hex")
const FILM = Buffer.from("Lighthouse, frame 1")
const LAST_DAY = 7 // the policy in the license: play until day 7
const TOKENS = ["alice-token", "bob-token"] // what the site's own backend accepts as signed in
const REVOKED = ["oldlap01"] // the server's revocation list

const sha = (...parts: (Buffer | string)[]) => {
  const h = createHash("sha256")
  for (const p of parts) h.update(p)
  return h.digest()
}
const nonce = (n: number) => sha("nonce " + n).subarray(0, 16) // a real device uses 16 random bytes; fixed here so the output repeats

// @step keys
const pair = (prefix: string, seed: Buffer): Pair => {
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from(prefix, "hex"), seed]), format: "der", type: "pkcs8" }) // @note A 32-byte seed in the standard private-key wrapper. The same seed always gives the same key pair.
  return { priv, pub: Buffer.from(createPublicKey(priv).export({ format: "der", type: "spki" })).subarray(12) }
}
const edPair = (seed: Buffer) => pair("302e020100300506032b657004220420", seed) // @note Ed25519 signs.
const xPair = (seed: Buffer) => pair("302e020100300506032b656e04220420", seed) // @note X25519 agrees on a shared secret with someone else's public key.

const VENDOR = edPair(sha("toy vendor ca")), ROGUE = edPair(sha("toy rogue ca")), SERVER = edPair(sha("toy license server"))

function makeDevice(name: string, issuer: Pair = VENDOR): Device {
  const s = edPair(sha(name + " sign")), e = xPair(sha(name + " enc"))
  const body = Buffer.concat([Buffer.from(name), s.pub, e.pub]) // @note The certificate body: an 8-byte device ID and the two public keys. 72 bytes.
  return { id: Buffer.from(name), sign: s, enc: e, cert: Buffer.concat([body, sign(null, Buffer.concat([Buffer.from("cert:"), body]), issuer.priv)]) } // @note The vendor signs the body. That signature is the link of the chain.
}
// @end

const ALICE = makeDevice("alice-01"), BOB = makeDevice("bobtv-01")
const OLD = makeDevice("oldlap01"), MALLORY = makeDevice("mallory1", ROGUE)

// @step request
function makeRequest(dev: Device, keyId: Buffer, n: Buffer, signer: Pair = dev.sign): Buffer {
  const body = Buffer.concat([keyId, n, dev.cert]) // @note The key ID from the pssh, a fresh nonce and the device certificate: 16 + 16 + 136 bytes.
  return Buffer.concat([body, sign(null, Buffer.concat([Buffer.from("requ:"), body]), signer.priv)]) // @note The device signs all of it, so nothing can be changed on the way.
}
// @end

const verify = (pub: Buffer, tag: string, body: Buffer, sig: Buffer) =>
  edCheck(null, Buffer.concat([Buffer.from(tag), body]), createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" }), sig)
const shared = (priv: KeyObject, pub: Buffer) =>
  diffieHellman({ privateKey: priv, publicKey: createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b656e032100", "hex"), pub]), format: "der", type: "spki" }) })
const derive = (secret: Buffer, n: Buffer, eph: Buffer, encPub: Buffer) =>
  Buffer.from(hkdfSync("sha256", secret, n, Buffer.concat([Buffer.from("toy-lic"), eph, encPub]), 28)) // 16 bytes of AES key, then a 12-byte GCM nonce

// @step server
function handle(seen: string[], token: string, req: Buffer): Reply {
  if (!TOKENS.includes(token)) return { data: null, why: "not signed in" } // @note The site's own backend checks the viewer, then forwards the request bytes unread.
  return issue(seen, req)
}

function issue(seen: string[], req: Buffer): Reply {
  if (req.length !== 232) return { data: null, why: "malformed request" }
  const cert = req.subarray(32, 168), body = cert.subarray(0, 72)
  if (!verify(VENDOR.pub, "cert:", body, cert.subarray(72))) return { data: null, why: "certificate not signed by the vendor" } // @note The chain check: does the vendor's signature on the certificate hold?
  if (REVOKED.includes(body.subarray(0, 8).toString())) return { data: null, why: "device revoked" } // @note A device known to be broken is refused even though its certificate is genuine.
  if (!verify(body.subarray(8, 40), "requ:", req.subarray(0, 168), req.subarray(168))) return { data: null, why: "bad request signature" } // @note The request was signed with the key in the certificate: whoever sent it holds that key.
  if (!req.subarray(0, 16).equals(KEY_ID)) return { data: null, why: "unknown key ID" }
  const n = req.subarray(16, 32), encPub = Buffer.from(body.subarray(40, 72))
  if (seen.includes(n.toString("hex"))) return { data: null, why: "nonce already used" } // @note A request seen before is a copy. Remember a nonce only after every check above has passed.
  seen.push(n.toString("hex"))
  const eph = xPair(sha("ephemeral", n)) // @note A one-time key pair for this response. Fixed here for repeatable output; real servers use a random one.
  const okm = derive(shared(eph.priv, encPub), n, eph.pub, encPub) // @note The shared secret only this device can also work out.
  const last = Buffer.alloc(4)
  last.writeUInt32BE(LAST_DAY)
  const plain = Buffer.concat([KEY_ID, CONTENT_KEY, last]) // @note The license: key ID, content key and the policy (the last day).
  const c = createCipheriv("aes-128-gcm", okm.subarray(0, 16), okm.subarray(16))
  c.setAAD(Buffer.concat([n, body.subarray(0, 8)])) // @note The nonce and device ID are authenticated but not hidden.
  const sealed = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]) // @note AES-GCM seals it.
  const head = Buffer.concat([n, eph.pub, sealed])
  return { data: Buffer.concat([head, sign(null, Buffer.concat([Buffer.from("resp:"), head]), SERVER.priv)]), why: "" } // @note The server signs the whole response, so the CDM can tell it is genuine.
}
// @end

// @step cdm
function openLicense(dev: Device, outstanding: Buffer, resp: Buffer, today: number, checkNonce = true): Reply {
  if (resp.length !== 164) return { data: null, why: "malformed response" }
  const n = resp.subarray(0, 16), eph = resp.subarray(16, 48), sealed = resp.subarray(48, 100)
  if (checkNonce && !n.equals(outstanding)) return { data: null, why: "response is for a different request" } // @note The CDM only accepts an answer to the request it made itself.
  if (!verify(SERVER.pub, "resp:", resp.subarray(0, 100), resp.subarray(100))) return { data: null, why: "bad server signature" } // @note The server's public key is built into the CDM.
  const okm = derive(shared(dev.enc.priv, Buffer.from(eph)), n, eph, dev.enc.pub) // @note Only this device's private key gives the same secret.
  const d = createDecipheriv("aes-128-gcm", okm.subarray(0, 16), okm.subarray(16))
  d.setAAD(Buffer.concat([n, dev.id]))
  d.setAuthTag(sealed.subarray(36))
  let plain: Buffer
  try {
    plain = Buffer.concat([d.update(sealed.subarray(0, 36)), d.final()]) // @note A wrong device, or any changed byte, fails the GCM tag.
  } catch {
    return { data: null, why: "license cannot be opened" }
  }
  if (today > plain.readUInt32BE(32)) return { data: null, why: "license expired" } // @note The CDM enforces the policy, not the page.
  return { data: plain.subarray(16, 32), why: "" } // @note The key stays inside the CDM. In this toy that is only a promise.
}
// @end

const ctr = (key: Buffer, data: Buffer) => {
  const c = createCipheriv("aes-128-ctr", key, Buffer.concat([IV, Buffer.alloc(8)]))
  return Buffer.concat([c.update(data), c.final()])
}
const FILM_CT = ctr(CONTENT_KEY, FILM)
const result = (r: Reply) => (r.data ? `plays "${ctr(r.data, FILM_CT).toString()}"` : "refused, " + r.why)
const show = (label: string, text: string) => console.log(label.padEnd(36) + ": " + text)
const flip = (b: Buffer, at: number) => { const c = Buffer.from(b); c[at] ^= 1; return c }

function through(seen: string[], dev: Device, outstanding: Buffer, req: Buffer, token: string, tamper: (r: Buffer) => Buffer = (r) => r) {
  const r = handle(seen, token, req)
  return r.data ? result(openLicense(dev, outstanding, tamper(r.data), 3)) : result(r)
}

const req = makeRequest(ALICE, KEY_ID, nonce(1))
const resp = handle([], "alice-token", req).data!
show("request from alice-01", req.length + " bytes, sha-256 starts " + sha(req).toString("hex").slice(0, 16))
show("license response", resp.length + " bytes, sha-256 starts " + sha(resp).toString("hex").slice(0, 16))
show("key bytes visible to the page", Buffer.concat([req, resp]).includes(CONTENT_KEY) ? "yes" : "no") // the page sees both messages
for (const day of [3, 9]) show("alice-01, day " + day, result(openLicense(ALICE, nonce(1), resp, day)))
show("no sign-in at the proxy", through([], ALICE, nonce(1), req, ""))
show("replayed request", through([nonce(1).toString("hex")], BOB, nonce(60), req, "bob-token"))
show("unknown device, rogue vendor", through([], MALLORY, nonce(2), makeRequest(MALLORY, KEY_ID, nonce(2)), "bob-token"))
show("alice-01 certificate, bobtv-01 key", through([], BOB, nonce(3), makeRequest(ALICE, KEY_ID, nonce(3), BOB.sign), "bob-token"))
show("revoked device oldlap01", through([], OLD, nonce(4), makeRequest(OLD, KEY_ID, nonce(4)), "alice-token"))
show("request edited in transit", result(handle([], "alice-token", flip(req, 3))))
show("unknown key ID", result(handle([], "bob-token", makeRequest(BOB, Buffer.from("11112222333344445555666677778888", "hex"), nonce(5)))))
show("response edited in transit", through([], ALICE, nonce(1), req, "alice-token", (r) => flip(r, 60)))
show("old response replayed", through([nonce(1).toString("hex")], ALICE, nonce(2), makeRequest(ALICE, KEY_ID, nonce(2)), "alice-token", () => resp))
show("alice-01 response on bobtv-01", through([], BOB, nonce(60), req, "alice-token"))
show("same, nonce check skipped", result(openLicense(BOB, nonce(1), resp, 3, false)))
