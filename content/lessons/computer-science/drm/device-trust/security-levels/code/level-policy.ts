// A toy license server that reads a device's security level from a vendor-signed certificate and grants keys per level and per
// screen cable (HDCP). A toy of our own: real certificate formats and policies are not public. Keys come from fixed seeds, so every run prints the same text.
import { createHash, createPrivateKey, createPublicKey, sign, verify as edCheck, type KeyObject } from "node:crypto"

type Pair = { priv: KeyObject; pub: Buffer }
type Device = { key: Pair; cert: Buffer }

const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
const OTHER_KEY_ID = "11112222333344445555666677778888"
const HDCP_NAME = ["none", "1.4", "2.2", "2.3"]
const REVOKED_MODELS = ["oldtv-x1"] // a whole model: every device built like it
const REVOKED_DEVICES = ["bobtv-02"] // one single device

const pair = (seedText: string): Pair => {
  const seed = createHash("sha256").update(seedText).digest()
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]), format: "der", type: "pkcs8" })
  return { priv, pub: Buffer.from(createPublicKey(priv).export({ format: "der", type: "spki" })).subarray(12) }
}
const VENDOR = pair("toy vendor ca"), ROGUE = pair("toy rogue ca")

const signWith = (k: Pair, tag: string, body: Buffer) => sign(null, Buffer.concat([Buffer.from(tag), body]), k.priv)
const verify = (pub: Buffer, tag: string, body: Buffer, sig: Buffer) =>
  edCheck(null, Buffer.concat([Buffer.from(tag), body]), createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" }), sig)

// @step certificate
function makeDevice(model: string, id: string, level: string, issuer: Pair = VENDOR): Device {
  const key = pair(id + " sign")
  const body = Buffer.concat([Buffer.from(model), Buffer.from(id), Buffer.from(level), key.pub]) // @note The certificate body: 8-byte model, 8-byte device ID, one level character ("1" or "3") and the device's public key. 49 bytes.
  return { key, cert: Buffer.concat([body, signWith(issuer, "cert:", body)]) } // @note The vendor signs the body. The level is inside what is signed, so it cannot be changed afterwards.
}
// @end

// @step request
function makeRequest(dev: Device, keyId: string, hdcp: string, signer: Pair = dev.key): Buffer {
  const body = Buffer.concat([Buffer.from(keyId, "hex"), Buffer.from(hdcp), dev.cert]) // @note The key ID, the HDCP version the CDM reports for the screen cable ("0" none, "1" 1.4, "2" 2.2, "3" 2.3) and the certificate. 130 bytes.
  return Buffer.concat([body, signWith(signer, "requ:", body)]) // @note The device signs all of it. Only the holder of the device key can make this signature.
}
// @end

// @step decide
function decide(req: Buffer, claimed: string): string { // claimed is whatever the page wrote beside the request, such as "level=L1". It is never read.
  void claimed
  if (req.length !== 194) return "refused: bad request length"
  const body = req.subarray(0, 130), cert = req.subarray(17, 130)
  if (!verify(VENDOR.pub, "cert:", cert.subarray(0, 49), cert.subarray(49))) return "refused: certificate not signed by the vendor" // @note The chain check: did the vendor sign this certificate, level byte included?
  if (!verify(cert.subarray(17, 49), "requ:", body, req.subarray(130))) return "refused: bad request signature" // @note The request was signed with the key in the certificate.
  const model = cert.subarray(0, 8).toString(), id = cert.subarray(8, 16).toString(), level = String.fromCharCode(cert[16])
  if (REVOKED_MODELS.includes(model)) return "refused: model revoked" // @note Revoke a model and every device of it is refused.
  if (REVOKED_DEVICES.includes(id)) return "refused: device revoked" // @note Or revoke one device and its siblings still work.
  if (level !== "1" && level !== "3") return "refused: unknown level" // @note A level this server does not know is refused, even when the vendor signed it.
  if (req.subarray(0, 16).toString("hex") !== KEY_ID) return "refused: unknown key ID"
  const hdcp = req[16] - 48
  if (!(hdcp >= 0 && hdcp <= 3)) return "refused: unknown HDCP value"
  const tracks = ["sd"] // @note Every level gets standard definition.
  if (level === "1" && hdcp >= 1) tracks.push("hd") // @note High definition: hardware-backed (L1) and at least HDCP 1.4 on the cable.
  if (level === "1" && hdcp >= 2) tracks.push("uhd") // @note 4K: hardware-backed (L1) and at least HDCP 2.2. A software device could report any HDCP value, so its report is not trusted for this.
  return `ok: level=L${level} hdcp=${HDCP_NAME[hdcp]} tracks=${tracks.join(",")}`
}
// @end

const PHONE = makeDevice("phone-a1", "alice-01", "1")
const TV = makeDevice("tv4k-b02", "bobtv-01", "1")
const TV_REVOKED = makeDevice("tv4k-b02", "bobtv-02", "1")
const OLD_TV = makeDevice("oldtv-x1", "oldtv-01", "1")
const LAPTOP = makeDevice("lapsoft1", "lap-0001", "3")
const ROGUE_PHONE = makeDevice("phone-a1", "rogue-01", "1", ROGUE)
const ODD_LEVEL = makeDevice("phone-a1", "odd-0001", "9")

const edited = (req: Buffer, at: number, to: string) => {
  const b = Buffer.from(req)
  b[at] = to.charCodeAt(0)
  return b
}

const CASES: [string, () => string][] = [
  ["alice phone, L1, HDCP 2.2", () => decide(makeRequest(PHONE, KEY_ID, "2"), "")],
  ["alice phone, L1, HDCP 1.4", () => decide(makeRequest(PHONE, KEY_ID, "1"), "")],
  ["alice phone, L1, no HDCP", () => decide(makeRequest(PHONE, KEY_ID, "0"), "")],
  ["bob tv, L1, HDCP 2.3", () => decide(makeRequest(TV, KEY_ID, "3"), "")],
  ["laptop, L3, HDCP 2.3", () => decide(makeRequest(LAPTOP, KEY_ID, "3"), "")],
  ["laptop, page claims level=L1", () => decide(makeRequest(LAPTOP, KEY_ID, "3"), "level=L1")],
  ["laptop certificate, level edited 3 to 1", () => decide(edited(makeRequest(LAPTOP, KEY_ID, "3"), 33, "1"), "")],
  ["phone request, HDCP edited 1.4 to 2.2", () => decide(edited(makeRequest(PHONE, KEY_ID, "1"), 16, "2"), "")],
  ["phone certificate from a rogue vendor", () => decide(makeRequest(ROGUE_PHONE, KEY_ID, "2"), "")],
  ["revoked model oldtv-x1", () => decide(makeRequest(OLD_TV, KEY_ID, "2"), "")],
  ["revoked device bobtv-02, same model as tv", () => decide(makeRequest(TV_REVOKED, KEY_ID, "2"), "")],
  ["vendor-signed certificate with level 9", () => decide(makeRequest(ODD_LEVEL, KEY_ID, "2"), "")],
  ["signed request with HDCP value 9", () => decide(makeRequest(PHONE, KEY_ID, "9"), "")],
  ["unknown key ID", () => decide(makeRequest(PHONE, OTHER_KEY_ID, "2"), "")],
  ["request cut by one byte", () => decide(makeRequest(PHONE, KEY_ID, "2").subarray(1), "")],
  ["empty request", () => decide(Buffer.alloc(0), "")],
]
for (const [label, run] of CASES) console.log(`${label.padEnd(42)}: ${run()}`)
