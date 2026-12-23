// A toy license server for "Security levels and trusted hardware": the server reads a device's security level from a certificate
// that a toy vendor signed, never from a field the page sends, then grants keys per level and per screen cable (HDCP).
// This is NOT the Widevine or PlayReady format or policy. Their formats are not public, and the numbers here are a made-up service's.
// Primitive: Ed25519 (RFC 8032), from Node's OpenSSL. Node only: the page's figures use components/lesson/seclevel/policy.ts and data.ts.
import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto"
import { HDCP_NAME, TRACKS, tracksFor } from "../components/lesson/seclevel/policy.ts"

export const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
export const OTHER_KEY_ID = "11112222333344445555666677778888"
export const REVOKED_MODELS = ["oldtv-x1"]
export const REVOKED_DEVICES = ["bobtv-02"]

export const sha = (s: string) => createHash("sha256").update(s).digest()
export type Pair = { priv: KeyObject; pub: Buffer }
export const edPair = (seed: Buffer): Pair => {
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]), format: "der", type: "pkcs8" })
  return { priv, pub: Buffer.from(createPublicKey(priv).export({ format: "der", type: "spki" })).subarray(12) }
}
export const edSign = (priv: KeyObject, tag: string, body: Buffer) => sign(null, Buffer.concat([Buffer.from(tag), body]), priv)
export const edVerify = (pub: Buffer, tag: string, body: Buffer, sig: Buffer) =>
  verify(null, Buffer.concat([Buffer.from(tag), body]), createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" }), sig)

export const VENDOR = edPair(sha("toy vendor ca"))
export const ROGUE = edPair(sha("toy rogue ca"))

// certificate body: model 8 bytes, device ID 8, level 1 (ASCII "1" or "3"), device public key 32 = 49; plus a 64-byte vendor signature
// request body: key ID 16, HDCP 1 (ASCII "0" to "3"), certificate 113 = 130; plus a 64-byte device signature
export const CERT_LEN = 113
export const REQUEST_LEN = 194
export type Device = { model: string; id: string; sign: Pair; cert: Buffer }
export function makeDevice(model: string, id: string, level: string, issuer: Pair = VENDOR): Device {
  const s = edPair(sha(id + " sign"))
  const body = Buffer.concat([Buffer.from(model), Buffer.from(id), Buffer.from(level), s.pub])
  return { model, id, sign: s, cert: Buffer.concat([body, edSign(issuer.priv, "cert:", body)]) }
}
export function makeRequest(dev: Device, keyId: string, hdcp: string, signer: Pair = dev.sign): Buffer {
  const body = Buffer.concat([Buffer.from(keyId, "hex"), Buffer.from(hdcp), dev.cert])
  return Buffer.concat([body, edSign(signer.priv, "requ:", body)])
}

// The server. `claimed` is whatever the page wrote beside the request (a query string, say). It is never read.
export function decide(req: Buffer, claimed: string): string {
  void claimed
  if (req.length !== REQUEST_LEN) return "refused: bad request length"
  const body = req.subarray(0, 130), cert = req.subarray(17, 130)
  if (!edVerify(VENDOR.pub, "cert:", cert.subarray(0, 49), cert.subarray(49))) return "refused: certificate not signed by the vendor"
  if (!edVerify(cert.subarray(17, 49), "requ:", body, req.subarray(130))) return "refused: bad request signature"
  const model = cert.subarray(0, 8).toString(), id = cert.subarray(8, 16).toString(), level = String.fromCharCode(cert[16])
  if (REVOKED_MODELS.includes(model)) return "refused: model revoked"
  if (REVOKED_DEVICES.includes(id)) return "refused: device revoked"
  if (level !== "1" && level !== "3") return "refused: unknown level"
  if (req.subarray(0, 16).toString("hex") !== KEY_ID) return "refused: unknown key ID"
  const hdcp = req[16] - 48
  if (!(hdcp >= 0 && hdcp <= 3)) return "refused: unknown HDCP value"
  const names = tracksFor(level === "1" ? "L1" : "L3", hdcp)
  return `ok: level=L${level} hdcp=${HDCP_NAME[hdcp]} tracks=${names.join(",")}`
}

export const D = {
  phone: makeDevice("phone-a1", "alice-01", "1"),
  tv: makeDevice("tv4k-b02", "bobtv-01", "1"),
  tvRevoked: makeDevice("tv4k-b02", "bobtv-02", "1"),
  oldTv: makeDevice("oldtv-x1", "oldtv-01", "1"),
  laptop: makeDevice("lapsoft1", "lap-0001", "3"),
  rogue: makeDevice("phone-a1", "rogue-01", "1", ROGUE),
  oddLevel: makeDevice("phone-a1", "odd-0001", "9"),
}
const edited = (req: Buffer, at: number, to: string) => { const b = Buffer.from(req); b[at] = to.charCodeAt(0); return b }

export const LABEL_WIDTH = 42
export const CASES: [string, () => string][] = [
  ["alice phone, L1, HDCP 2.2", () => decide(makeRequest(D.phone, KEY_ID, "2"), "")],
  ["alice phone, L1, HDCP 1.4", () => decide(makeRequest(D.phone, KEY_ID, "1"), "")],
  ["alice phone, L1, no HDCP", () => decide(makeRequest(D.phone, KEY_ID, "0"), "")],
  ["bob tv, L1, HDCP 2.3", () => decide(makeRequest(D.tv, KEY_ID, "3"), "")],
  ["laptop, L3, HDCP 2.3", () => decide(makeRequest(D.laptop, KEY_ID, "3"), "")],
  ["laptop, page claims level=L1", () => decide(makeRequest(D.laptop, KEY_ID, "3"), "level=L1")],
  ["laptop certificate, level edited 3 to 1", () => decide(edited(makeRequest(D.laptop, KEY_ID, "3"), 33, "1"), "")],
  ["phone request, HDCP edited 1.4 to 2.2", () => decide(edited(makeRequest(D.phone, KEY_ID, "1"), 16, "2"), "")],
  ["phone certificate from a rogue vendor", () => decide(makeRequest(D.rogue, KEY_ID, "2"), "")],
  ["revoked model oldtv-x1", () => decide(makeRequest(D.oldTv, KEY_ID, "2"), "")],
  ["revoked device bobtv-02, same model as tv", () => decide(makeRequest(D.tvRevoked, KEY_ID, "2"), "")],
  ["vendor-signed certificate with level 9", () => decide(makeRequest(D.oddLevel, KEY_ID, "2"), "")],
  ["signed request with HDCP value 9", () => decide(makeRequest(D.phone, KEY_ID, "9"), "")],
  ["unknown key ID", () => decide(makeRequest(D.phone, OTHER_KEY_ID, "2"), "")],
  ["request cut by one byte", () => decide(makeRequest(D.phone, KEY_ID, "2").subarray(1), "")],
  ["empty request", () => decide(Buffer.alloc(0), "")],
]
export const listingLines = () => CASES.map(([l, f]) => `${l.padEnd(LABEL_WIDTH)}: ${f()}`)
export { TRACKS }
