// A toy license exchange for "How a license is fetched": a device certificate chained to a toy vendor, a signed request with a
// fresh nonce, a license server that answers with the content key sealed for one device, and a CDM that checks and opens it.
// This is NOT the Widevine format or any real system's. Real formats differ, and the Widevine protocol is not public.
// Primitives (Node's OpenSSL): Ed25519 (RFC 8032), X25519 (RFC 7748), HKDF-SHA256 (RFC 5869), AES-128-GCM (NIST SP 800-38D).
// Node only: the page's figures read the numbers from components/lesson/licfetch/data.ts, which the check compares with buildData().
import {
  createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, hkdfSync, sign, verify, type KeyObject,
} from "node:crypto"

export const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
export const CONTENT_KEY = "8a2f2a112c8b2bb32350df1dc6e93ae1"
export const IV = "f0e1d2c3b4a59687" // the film's CENC IV, as in "What DRM is"
export const FILM = "Lighthouse, frame 1"
export const LAST_DAY = 7 // the policy in the license: play until day 7
export const OTHER_KEY_ID = "11112222333344445555666677778888" // a key ID the server has no key for
export const TOKENS = ["alice-token", "bob-token"] // what the site's own backend accepts as signed in
export const REVOKED = ["oldlap01"]

export const sha = (...p: (Buffer | string)[]) => { const h = createHash("sha256"); for (const x of p) h.update(x); return h.digest() }
const hex = (b: Buffer) => b.toString("hex")

// --- keys: every key comes from a seed, so every run prints the same bytes. A real device and server use random keys.
const ED_PKCS8 = Buffer.from("302e020100300506032b657004220420", "hex")
const X_PKCS8 = Buffer.from("302e020100300506032b656e04220420", "hex")
const ED_SPKI = Buffer.from("302a300506032b6570032100", "hex")
const X_SPKI = Buffer.from("302a300506032b656e032100", "hex")
export type Pair = { priv: KeyObject; pub: Buffer }
export const edPair = (seed: Buffer): Pair => {
  const priv = createPrivateKey({ key: Buffer.concat([ED_PKCS8, seed]), format: "der", type: "pkcs8" })
  return { priv, pub: Buffer.from(createPublicKey(priv).export({ format: "der", type: "spki" })).subarray(12) }
}
export const xPair = (seed: Buffer): Pair => {
  const priv = createPrivateKey({ key: Buffer.concat([X_PKCS8, seed]), format: "der", type: "pkcs8" })
  return { priv, pub: Buffer.from(createPublicKey(priv).export({ format: "der", type: "spki" })).subarray(12) }
}
export const edSign = (priv: KeyObject, tag: string, body: Buffer) => sign(null, Buffer.concat([Buffer.from(tag), body]), priv)
export const edVerify = (pub: Buffer, tag: string, body: Buffer, sig: Buffer) =>
  verify(null, Buffer.concat([Buffer.from(tag), body]), createPublicKey({ key: Buffer.concat([ED_SPKI, pub]), format: "der", type: "spki" }), sig)
export const xShared = (priv: KeyObject, pub: Buffer) =>
  diffieHellman({ privateKey: priv, publicKey: createPublicKey({ key: Buffer.concat([X_SPKI, pub]), format: "der", type: "spki" }) })

export const VENDOR = edPair(sha("toy vendor ca"))
export const ROGUE = edPair(sha("toy rogue ca"))
export const SERVER = edPair(sha("toy license server"))

// --- layout of the three messages (bytes)
export const LAYOUT = {
  cert: [["device ID", 8], ["signing key", 32], ["encryption key", 32], ["vendor signature", 64]],
  request: [["key ID", 16], ["nonce", 16], ["certificate", 136], ["device signature", 64]],
  response: [["nonce", 16], ["ephemeral key", 32], ["sealed license", 52], ["server signature", 64]],
} as const
export const CERT_LEN = 136
export const REQUEST_LEN = 232
export const RESPONSE_LEN = 164

export type Device = { id: string; sign: Pair; enc: Pair; cert: Buffer }
export function makeDevice(id: string, issuer: Pair = VENDOR): Device {
  const s = edPair(sha(id + " sign")), e = xPair(sha(id + " enc"))
  const body = Buffer.concat([Buffer.from(id), s.pub, e.pub])
  return { id, sign: s, enc: e, cert: Buffer.concat([body, edSign(issuer.priv, "cert:", body)]) }
}
export const DEVICES = {
  alice: makeDevice("alice-01"), bob: makeDevice("bobtv-01"), old: makeDevice("oldlap01"), mallory: makeDevice("mallory1", ROGUE),
}
export const nonce = (n: number) => sha("nonce " + n).subarray(0, 16)

export function makeRequest(dev: Device, keyId: string, nonceBytes: Buffer, signer: Pair = dev.sign): Buffer {
  const body = Buffer.concat([Buffer.from(keyId, "hex"), nonceBytes, dev.cert])
  return Buffer.concat([body, edSign(signer.priv, "requ:", body)])
}

// --- checks that can be switched off, to see what each one stops
export type Check = "token" | "chain" | "revoked" | "request-sig" | "nonce-fresh" | "response-nonce" | "response-sig"
export const CHECKS: { id: Check; where: string; label: string }[] = [
  { id: "token", where: "proxy", label: "the backend checks the viewer is signed in" },
  { id: "chain", where: "server", label: "the server checks the certificate chains to the vendor" },
  { id: "revoked", where: "server", label: "the server checks the revocation list" },
  { id: "request-sig", where: "server", label: "the server checks the device signature on the request" },
  { id: "nonce-fresh", where: "server", label: "the server refuses a nonce it has seen" },
  { id: "response-nonce", where: "CDM", label: "the CDM checks the response answers its own request" },
  { id: "response-sig", where: "CDM", label: "the CDM checks the server signature" },
]

export type Server = { seen: Set<string> }
export const newServer = (): Server => ({ seen: new Set() })
export type Failure = { ok: false; stage: "proxy" | "server" | "cdm"; reason: string }
const fail = (stage: Failure["stage"], reason: string): Failure => ({ ok: false, stage, reason })

const info = (eph: Buffer, encPub: Buffer) => Buffer.concat([Buffer.from("toy-lic"), eph, encPub])
const derive = (shared: Buffer, n: Buffer, eph: Buffer, encPub: Buffer) =>
  Buffer.from(hkdfSync("sha256", shared, n, info(eph, encPub), 28)) // 16 bytes of AES key, then a 12-byte GCM nonce

/** Everything in a response before the signature: the nonce, a one-time public key, and the license sealed for one device. */
export function seal(n: Buffer, deviceId: Buffer, encPub: Buffer, plain: Buffer): Buffer {
  const eph = xPair(sha("ephemeral", n)) // fixed here so the output repeats; a real server uses a fresh random key every time
  const okm = derive(xShared(eph.priv, encPub), n, eph.pub, encPub)
  const c = createCipheriv("aes-128-gcm", okm.subarray(0, 16), okm.subarray(16))
  c.setAAD(Buffer.concat([n, deviceId]))
  return Buffer.concat([n, eph.pub, c.update(plain), c.final(), c.getAuthTag()])
}

/** The license server: checks the request, then seals the key for the device named in the certificate. */
export function issue(srv: Server, req: Buffer, off: Check[] = []): { ok: true; response: Buffer } | Failure {
  if (req.length !== REQUEST_LEN) return fail("server", "malformed request")
  const cert = req.subarray(32, 168), body = cert.subarray(0, 72)
  if (!off.includes("chain") && !edVerify(VENDOR.pub, "cert:", body, cert.subarray(72))) return fail("server", "certificate not signed by the vendor")
  const id = body.subarray(0, 8).toString()
  if (!off.includes("revoked") && REVOKED.includes(id)) return fail("server", "device revoked")
  const signPub = body.subarray(8, 40), encPub = Buffer.from(body.subarray(40, 72))
  if (!off.includes("request-sig") && !edVerify(signPub, "requ:", req.subarray(0, 168), req.subarray(168))) return fail("server", "bad request signature")
  const kid = req.subarray(0, 16), n = req.subarray(16, 32)
  if (hex(kid) !== KEY_ID) return fail("server", "unknown key ID")
  if (!off.includes("nonce-fresh") && srv.seen.has(hex(n))) return fail("server", "nonce already used")
  srv.seen.add(hex(n)) // only after every check above passed, so a stranger cannot use up nonces
  const last = Buffer.alloc(4); last.writeUInt32BE(LAST_DAY)
  const head = seal(n, body.subarray(0, 8), encPub, Buffer.concat([kid, Buffer.from(CONTENT_KEY, "hex"), last]))
  return { ok: true, response: Buffer.concat([head, edSign(SERVER.priv, "resp:", head)]) }
}

/** The backend in front of the license server: it only checks that the viewer is signed in, then forwards the bytes. */
export function handle(srv: Server, token: string, req: Buffer, off: Check[] = []) {
  if (!off.includes("token") && !TOKENS.includes(token)) return fail("proxy", "not signed in")
  return issue(srv, req, off)
}

/** The CDM: checks the response against the request it sent, opens it, and keeps the key inside. */
export function open(dev: Device, outstanding: Buffer, resp: Buffer, today: number, off: Check[] = [], checkNonce = true):
  { ok: true; key: Buffer } | Failure {
  if (resp.length !== RESPONSE_LEN) return fail("cdm", "malformed response")
  const n = resp.subarray(0, 16), eph = resp.subarray(16, 48), sealed = resp.subarray(48, 100)
  if (checkNonce && !off.includes("response-nonce") && !n.equals(outstanding)) return fail("cdm", "response is for a different request")
  if (!off.includes("response-sig") && !edVerify(SERVER.pub, "resp:", resp.subarray(0, 100), resp.subarray(100))) return fail("cdm", "bad server signature")
  const okm = derive(xShared(dev.enc.priv, Buffer.from(eph)), n, eph, dev.enc.pub)
  const d = createDecipheriv("aes-128-gcm", okm.subarray(0, 16), okm.subarray(16))
  d.setAAD(Buffer.concat([n, Buffer.from(dev.id)]))
  d.setAuthTag(sealed.subarray(36))
  let plain: Buffer
  try { plain = Buffer.concat([d.update(sealed.subarray(0, 36)), d.final()]) } catch { return fail("cdm", "license cannot be opened") }
  if (today > plain.readUInt32BE(32)) return fail("cdm", "license expired")
  return { ok: true, key: plain.subarray(16, 32) }
}

/** AES-128 counter mode with the film's CENC IV: the same call locks and unlocks. */
export const ctr = (key: Buffer, data: Buffer) => {
  const c = createCipheriv("aes-128-ctr", key, Buffer.concat([Buffer.from(IV, "hex"), Buffer.alloc(8)]))
  return Buffer.concat([c.update(data), c.final()])
}
export const FILM_CT = hex(ctr(Buffer.from(CONTENT_KEY, "hex"), Buffer.from(FILM)))
export const play = (key: Buffer) => ctr(key, Buffer.from(FILM_CT, "hex")).toString()

// --- scenarios: each one is an attack or a mistake, run through the proxy, the server and the CDM
export type ScenarioId = "no-token" | "replay" | "rogue" | "other-sig" | "revoked" | "edit-response" | "old-response" | "other-device"
export const SCENARIOS: { id: ScenarioId; label: string; what: string }[] = [
  { id: "no-token", label: "A stranger with no account", what: "Someone who is not signed in sends a perfectly good request from a perfectly good device." },
  { id: "replay", label: "A recorded request, sent again", what: "A listener on the network copies Alice's request and sends the same bytes again from Bob's TV." },
  { id: "rogue", label: "A device with a certificate from another vendor", what: "A home-made player has its own certificate, signed by a different authority, and asks honestly." },
  { id: "other-sig", label: "Alice's certificate, Bob's signature", what: "Bob's TV puts Alice's certificate in its request but signs with its own key." },
  { id: "revoked", label: "A device on the revocation list", what: "Alice's old laptop, listed as broken, sends a valid request." },
  { id: "edit-response", label: "A response changed on the way back", what: "Someone on the network flips one byte of the sealed license in Alice's response." },
  { id: "old-response", label: "An old response played again", what: "Alice asks for a license twice. The first response is swapped in for the second." },
  { id: "other-device", label: "Alice's response on Bob's TV", what: "A copy of the response made for Alice's phone is handed to Bob's TV." },
]
export type Outcome = { plays: boolean; stage: Failure["stage"] | null; reason: string }
const flip = (b: Buffer, at: number) => { const c = Buffer.from(b); c[at] ^= 1; return c }

function through(srv: Server, dev: Device, n: Buffer, req: Buffer, token: string, day: number, off: Check[], resp?: (r: Buffer) => Buffer): Outcome {
  const r = handle(srv, token, req, off)
  if (!r.ok) return { plays: false, stage: r.stage, reason: r.reason }
  const o = open(dev, n, resp ? resp(r.response) : r.response, day, off)
  return o.ok ? { plays: true, stage: null, reason: play(o.key) } : { plays: false, stage: o.stage, reason: o.reason }
}

export function runScenario(id: ScenarioId, off: Check[] = []): Outcome {
  const srv = newServer(), A = DEVICES.alice, B = DEVICES.bob
  const req1 = makeRequest(A, KEY_ID, nonce(1))
  switch (id) {
    case "no-token": return through(srv, A, nonce(1), req1, "", 3, off)
    case "replay": { handle(srv, "alice-token", req1); return through(srv, B, nonce(60), req1, "bob-token", 3, off) }
    case "rogue": return through(srv, DEVICES.mallory, nonce(2), makeRequest(DEVICES.mallory, KEY_ID, nonce(2)), "bob-token", 3, off)
    case "other-sig": return through(srv, B, nonce(3), makeRequest(A, KEY_ID, nonce(3), B.sign), "bob-token", 3, off)
    case "revoked": return through(srv, DEVICES.old, nonce(4), makeRequest(DEVICES.old, KEY_ID, nonce(4)), "alice-token", 3, off)
    case "edit-response": return through(srv, A, nonce(1), req1, "alice-token", 3, off, (r) => flip(r, 60))
    case "old-response": {
      const first = handle(srv, "alice-token", req1)
      if (!first.ok) return { plays: false, stage: first.stage, reason: first.reason }
      return through(srv, A, nonce(2), makeRequest(A, KEY_ID, nonce(2)), "alice-token", 3, off, () => first.response)
    }
    case "other-device": return through(srv, B, nonce(60), req1, "alice-token", 3, off)
  }
}

// --- the lines the five listings print
export const RESULT = (o: Outcome) => (o.plays ? `plays "${o.reason}"` : "refused, " + o.reason)
export function listingLines(): string[] {
  const pad = (a: string, b: string) => a.padEnd(36) + ": " + b
  const A = DEVICES.alice, B = DEVICES.bob, srv = newServer()
  const req = makeRequest(A, KEY_ID, nonce(1))
  const r = handle(srv, "alice-token", req)
  if (!r.ok) throw new Error(r.reason)
  const out = [
    pad("request from alice-01", `${req.length} bytes, sha-256 starts ${hex(sha(req)).slice(0, 16)}`),
    pad("license response", `${r.response.length} bytes, sha-256 starts ${hex(sha(r.response)).slice(0, 16)}`),
    pad("key bytes visible to the page", Buffer.concat([req, r.response]).includes(Buffer.from(CONTENT_KEY, "hex")) ? "yes" : "no"),
  ]
  for (const day of [3, 9]) {
    const o = open(A, nonce(1), r.response, day)
    out.push(pad(`alice-01, day ${day}`, RESULT(o.ok ? { plays: true, stage: null, reason: play(o.key) } : { plays: false, stage: o.stage, reason: o.reason })))
  }
  const asked = (label: string, o: Outcome) => out.push(pad(label, RESULT(o)))
  asked("no sign-in at the proxy", runScenario("no-token"))
  asked("replayed request", runScenario("replay"))
  asked("unknown device, rogue vendor", runScenario("rogue"))
  asked("alice-01 certificate, bobtv-01 key", runScenario("other-sig"))
  asked("revoked device oldlap01", runScenario("revoked"))
  const edited = Buffer.from(req); edited[3] ^= 1 // a changed key ID, in transit
  const e = handle(newServer(), "alice-token", edited)
  out.push(pad("request edited in transit", RESULT({ plays: false, stage: "server", reason: e.ok ? "accepted" : e.reason })))
  const u = handle(newServer(), "bob-token", makeRequest(B, OTHER_KEY_ID, nonce(5)))
  out.push(pad("unknown key ID", RESULT({ plays: false, stage: "server", reason: u.ok ? "accepted" : u.reason })))
  asked("response edited in transit", runScenario("edit-response"))
  asked("old response replayed", runScenario("old-response"))
  asked("alice-01 response on bobtv-01", runScenario("other-device"))
  const fooled = open(B, nonce(1), r.response, 3, [], false) // the nonce check skipped: the seal itself still refuses
  out.push(pad("same, nonce check skipped", RESULT(fooled.ok ? { plays: true, stage: null, reason: play(fooled.key) } : { plays: false, stage: fooled.stage, reason: fooled.reason })))
  return out
}

// --- everything the page's figures show, in one object (components/lesson/licfetch/data.ts is this, written out)
export function buildData() {
  const A = DEVICES.alice, srv = newServer()
  const req = makeRequest(A, KEY_ID, nonce(1))
  const r = handle(srv, "alice-token", req)
  if (!r.ok) throw new Error(r.reason)
  const matrix: Record<string, Record<string, string>> = {}
  for (const s of SCENARIOS) {
    matrix[s.id] = {}
    for (const off of ["none", ...CHECKS.map((c) => c.id)]) {
      const o = runScenario(s.id, off === "none" ? [] : [off as Check])
      matrix[s.id][off] = (o.plays ? "plays|" : "refused|") + (o.stage ?? "") + "|" + o.reason
    }
  }
  return {
    request: hex(req), response: hex(r.response), cert: hex(A.cert),
    vendorKey: hex(VENDOR.pub), serverKey: hex(SERVER.pub), nonce: hex(nonce(1)),
    deviceId: A.id, signKey: hex(A.sign.pub), encKey: hex(A.enc.pub), eph: hex(r.response.subarray(16, 48)),
    filmCt: FILM_CT, matrix, layout: LAYOUT, scenarios: SCENARIOS, checks: CHECKS, lastDay: LAST_DAY,
    keyId: KEY_ID, contentKey: CONTENT_KEY, film: FILM, iv: IV,
  }
}
