// The account side of passkeys: the options we send at registration, the checks on the response, what we store, and what keeps Alice from locking herself out.
// Node built-ins only. The registration response below is built the way a browser builds it (attestation "none"); a real server gets it from navigator.credentials.create().
import { createHash } from "node:crypto"

const RP_ID = "example.com"
const RP_NAME = "Example"
const ORIGINS = ["https://login.example.com"]
const LIFE = 120
const ISSUED_AT = 1000
const HANDLE = Buffer.from( // 64 random bytes in real code (crypto.randomBytes(64)); no name, no email
  "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650", "hex")
const CHALLENGES: Record<string, string> = { // issued for the registration page; the value is the session
  "RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo": "r1",
  "DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI": "r2",
}
const CLIENT = '{"type":"webauthn.create","challenge":"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo","origin":"https://login.example.com","crossOrigin":false}'
const CLIENT_2 = '{"type":"webauthn.create","challenge":"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI","origin":"https://login.example.com","crossOrigin":false}'
// rpIdHash (32) | flags 45 (UP, UV, AT) | counter (4) | AAGUID (16) | id length (2) | id (16) | public key in COSE form (77)
const AUTH = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce1947450000000000000000000000000000000000000000001098ae178307cf96da4d8b9b83d8a0d77ba501020326200121582060fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb62258207903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"
const RECOVERY_HASHES = ["2a0f1f4a5cb998c54c4d890b4a7bd22697b48d9cf31c9272c43cd66fd93cc33f", "ce0f2615fa62d1d23a736e72ff7fabfffd2380ab10655d2c82927fed903ed291"]

type Line = [name: string, ok: boolean, detail: string]
type Server = { knownIds: Set<string>; used: Set<string> }
const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest()
const newServer = (): Server => ({ knownIds: new Set(), used: new Set() })

// @step options
function options(existingIds: string[]) {
  return {
    challenge: Object.keys(CHALLENGES)[0], // @note 32 random bytes from the operating system, remembered with the session that asked. Here a fixed one, so the output repeats.
    rp: { id: RP_ID, name: RP_NAME },
    user: { id: HANDLE.toString("base64url"), name: "alice@example.com", displayName: "Alice" }, // @note The id is the user handle: random, at most 64 bytes, never an email or a name. The name is only shown on screen.
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], // @note Algorithms we can verify, best first: -7 is ES256 (ECDSA on P-256), -257 is RS256.
    excludeCredentials: existingIds.map((id) => ({ type: "public-key", id })), // @note Passkeys Alice already has here. The browser will not make a second one on the same device.
    authenticatorSelection: { residentKey: "required", userVerification: "required" }, // @note A discoverable credential, so sign-in can start with no username, and a fingerprint, face or PIN every time.
    attestation: "none", // @note We do not ask which device model made the key.
  }
}
// @end

// @step cose
function parseCose(b: Buffer): [number, Buffer] | null {
  // a5 = map of five; 1:2 = key type EC2; 3:alg; -1:1 = curve P-256; -2 = x (32 bytes); -3 = y (32 bytes)
  const fixed: [number, number][] = [[0, 0xa5], [1, 1], [2, 2], [3, 3], [5, 0x20], [6, 1], [7, 0x21], [8, 0x58], [9, 0x20], [42, 0x22], [43, 0x58], [44, 0x20]]
  if (b.length !== 77 || fixed.some(([i, v]) => b[i] !== v) || b[4] < 0x20 || b[4] > 0x37) return null // @note This reads exactly one layout and refuses everything else. A real server uses a CBOR library.
  return [-1 - (b[4] - 0x20), Buffer.concat([Buffer.from([4]), b.subarray(10, 42), b.subarray(45, 77)])]
}
// @end

function verifyRegistration(srv: Server, session: string, now: number, client: string, auth: Buffer, transports: string[]): { lines: Line[]; record: Record<string, string | number> | null } {
  const lines: Line[] = []
  const step = (name: string, ok: boolean, detail: string) => { lines.push([name, ok, detail]); return ok }
  const fail = () => ({ lines, record: null })

  // @step response
  let c: Record<string, unknown> | null = null
  try {
    const j: unknown = JSON.parse(client)
    if (j && typeof j === "object" && !Array.isArray(j)) c = j as Record<string, unknown>
  } catch { /* not JSON */ }
  const n = auth.length >= 55 ? auth.readUInt16BE(53) : 0
  if (!c || auth.length < 55 + n + 77 || !(auth[32] & 0x40)) { // @note Attested credential data is only there when the AT flag (bit 6) is set. Check every length before slicing.
    step("format", false, "client data is not JSON or no attested credential data")
    return fail()
  }
  const flags = auth[32], credId = auth.subarray(55, 55 + n), cose = auth.subarray(55 + n)
  step("format", true, `${auth.length} bytes of authenticator data`)
  if (!step("type", c.type === "webauthn.create", `"${String(c.type)}"`)) return fail() // @note A registration response must say webauthn.create. A sign-in answer (webauthn.get) must not register a key.
  const chal = String(c.challenge)
  const issuedTo = CHALLENGES[chal]
  const used = srv.used.has(chal)
  if (issuedTo === session) srv.used.add(chal)
  let ok = false, detail: string
  if (issuedTo === undefined) detail = "not one we issued"
  else if (issuedTo !== session) detail = "issued to another session"
  else if (used) detail = "already used"
  else if (now - ISSUED_AT >= LIFE) detail = "expired"
  else { ok = true; detail = "issued by us, first use" }
  if (!step("challenge", ok, detail)) return fail()
  const origin = String(c.origin)
  if (!step("origin", ORIGINS.includes(origin), ORIGINS.includes(origin) ? origin : `${origin} is not on our list`)) return fail()
  const right = auth.subarray(0, 32).equals(sha256(RP_ID))
  if (!step("rpIdHash", right, right ? "SHA-256 of " + RP_ID : "hash of another site")) return fail()
  // @end

  // @step store
  const upuv = !!(flags & 1) && !!(flags & 4)
  if (!step("user", upuv, upuv ? `UP=1 UV=1` : !(flags & 1) ? "user not present (UP=0)" : "user not verified (UV=0)")) return fail() // @note We asked for user verification, so UV must be set. UP must always be set.
  const be = (flags >> 3) & 1, bs = (flags >> 4) & 1
  if (!step("backup", !(bs && !be), bs && !be ? "BS=1 but BE=0: impossible" : `BE=${be} BS=${bs}`)) return fail() // @note BE (can be backed up) is fixed for the life of the passkey. BS (is backed up now) can change. BS without BE cannot be true.
  const key = parseCose(cose)
  if (!step("key", !!key && key[0] === -7, !key ? "not an ES256 key layout" : key[0] === -7 ? "ES256, P-256 point of 65 bytes" : `alg ${key[0]} is not one we asked for`)) return fail() // @note The key must use an algorithm from the list we sent in the options.
  const fresh = !srv.knownIds.has(credId.toString("hex")) && credId.length <= 1023
  if (!step("credential id", fresh, fresh ? `${credId.length} bytes, new` : credId.length <= 1023 ? "already registered" : "longer than 1023 bytes")) return fail() // @note Two accounts must never share a credential id. Refusing a duplicate stops someone from registering a copy of a victim's passkey as their own.
  srv.knownIds.add(credId.toString("hex"))
  return { // @note The credential record: everything sign-in will need later. The counter starts at what the passkey reported, and the backup flags are stored for later comparison.
    lines,
    record: { id: credId.toString("hex"), "public key": key![1].toString("hex"), "sign count": auth.readUInt32BE(33), backup: be ? (bs ? "synced" : "can sync, not yet") : "device-bound", "user verified": flags & 4 ? "yes" : "no", transports: transports.join(",") },
  }
  // @end
}

// @step recovery
const removeCheck = (passkeys: number, hasRecovery: boolean) =>
  passkeys - 1 >= 1 ? "ok" : hasRecovery ? "ok, but only a recovery code is left" : "refused: add another passkey first" // @note Never let the last way in disappear. If one passkey is all there is, ask for a second one first.

function redeemRecovery(hashes: string[], code: string): string {
  const h = createHash("sha256").update(code.trim().toLowerCase()).digest("hex") // @note Codes are 80 random bits, so a fast hash is enough: there is nothing to guess. Normalise what the user typed before hashing.
  const i = hashes.indexOf(h)
  if (i < 0) return "refused"
  hashes.splice(i, 1) // @note Each code works once.
  return "accepted, code used up"
}
// @end

// @step demo
const srv = newServer()
const o = options([])
console.log("== registration options")
console.log(`challenge              : ${o.challenge} (${o.challenge.length} characters)`)
console.log(`rp                     : ${o.rp.id} (${o.rp.name})`)
console.log(`user.id                : ${o.user.id.length} characters, from ${HANDLE.length} random bytes`)
console.log(`user.name              : ${o.user.name}`)
console.log(`pubKeyCredParams       : ${o.pubKeyCredParams.map((p) => p.alg).join(", ")}`)
console.log(`excludeCredentials     : ${o.excludeCredentials.length} passkeys already registered`)
console.log(`authenticatorSelection : residentKey=${o.authenticatorSelection.residentKey} userVerification=${o.authenticatorSelection.userVerification}`)
console.log(`attestation            : ${o.attestation}`)
console.log("== genuine registration")
const auth = Buffer.from(AUTH, "hex")
const first = verifyRegistration(srv, "r1", 1012, CLIENT, auth, ["internal"])
for (const [name, ok, detail] of first.lines) console.log(`  ${name.padEnd(13)} ${ok ? "ok  " : "FAIL"} ${detail}`)
console.log("== stored record")
for (const [k, v] of Object.entries(first.record!)) console.log(`  ${k.padEnd(13)}: ${v}`)

const edit = (i: number, value: number) => { const b = Buffer.from(auth); b[i] = value; return b }
const cases: [string, Server, string, string, Buffer][] = [
  ["same answer again", srv, "r1", CLIENT, auth],
  ["same passkey, new challenge", srv, "r2", CLIENT_2, auth],
  ["sign-in answer, not a registration", newServer(), "r1", CLIENT.replace("webauthn.create", "webauthn.get"), auth],
  ["lookalike origin", newServer(), "r1", CLIENT.replace(".com", ".com.evil.test"), auth],
  ["other site's hash", newServer(), "r1", CLIENT, edit(0, auth[0] ^ 1)],
  ["user not verified", newServer(), "r1", CLIENT, edit(32, 0x41)],
  ["backed up but not eligible", newServer(), "r1", CLIENT, edit(32, 0x55)],
  ["key for another algorithm", newServer(), "r1", CLIENT, edit(75, 0x27)],
  ["no credential data (AT=0)", newServer(), "r1", CLIENT, edit(32, 0x05)],
  ["cut short", newServer(), "r1", CLIENT, auth.subarray(0, 100)],
  ["empty client data", newServer(), "r1", "", auth],
]
for (const [name, s, session, client, a] of cases) {
  const r = verifyRegistration(s, session, 1012, client, a, ["internal"])
  console.log(`${name.padEnd(35)}: ${r.record ? "stored" : "rejected: " + r.lines[r.lines.length - 1][2]}`)
}
console.log("== removing passkeys")
console.log(`${"only passkey, no recovery codes".padEnd(35)}: ${removeCheck(1, false)}`)
console.log(`${"one of two passkeys".padEnd(35)}: ${removeCheck(2, false)}`)
console.log(`${"only passkey, recovery codes left".padEnd(35)}: ${removeCheck(1, true)}`)
console.log("== recovery codes")
const hashes = [...RECOVERY_HASHES]
console.log(`${"right code".padEnd(35)}: ${redeemRecovery(hashes, "4fa9-27cc-b8e1-0d35-96ab")}`)
console.log(`${"same code again".padEnd(35)}: ${redeemRecovery(hashes, "4fa9-27cc-b8e1-0d35-96ab")}`)
console.log(`${"capitals and spaces".padEnd(35)}: ${redeemRecovery(hashes, " E03D-5B71-AA42-C8F6-1790 ")}`)
console.log(`${"wrong code".padEnd(35)}: ${redeemRecovery(hashes, "0000-0000-0000-0000-0000")}`)
console.log(`${"codes left".padEnd(35)}: ${hashes.length}`)
// @end
