// A server-side WebAuthn assertion check with node:crypto (built in, no packages).
// The data is one real assertion: P-256 key from RFC 6979 A.2.5 (a test key, never use it). A real server gets these fields from the browser.
import { createHash, createPublicKey, verify as ecdsaVerify } from "node:crypto"

const CLIENT_DATA = '{"type":"webauthn.get","challenge":"pqjedRPH69FRuIhfJcJFmAoEiSpwg_YaKAoUZUsbCDs","origin":"https://shop.example","crossOrigin":false}'
const AUTH_DATA = Buffer.from("0f59463c606c5b0e5d3da81f36e3f7c175ac230c60e75c2144ce3b752247607c1d00000008", "hex")
const SIGNATURE = Buffer.from("3045022100cd39dd1703f3f1dbabe1b0d52396504090f13b723b39623421bfb1985398b4e00220563eec9eb28f51d4fbe4495250b1fe4678d1dabd6f38d3ef313c12a05517b040", "hex")
const PUBLIC_KEY = Buffer.from("0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299", "hex")
const CHALLENGE = Buffer.from("a6a8de7513c7ebd151b8885f25c245980a04892a7083f61a280a14654b1b083b", "hex") // what the server issued for this login
const RP_ID = "shop.example"
const ORIGINS = ["https://shop.example"]
const STORED_COUNTER = 7
const SPKI_P256 = Buffer.from("3059301306072a8648ce3d020106082a8648ce3d030107034200", "hex") // the wrapper that says "P-256 public key follows"

const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest()

function verify(clientData: string, authData: Buffer, signature: Buffer, challenge: Buffer, stored: number): string {
  // @step parse
  let c: Record<string, unknown> | null = null
  try {
    const j: unknown = JSON.parse(clientData)
    if (j && typeof j === "object" && !Array.isArray(j)) c = j as Record<string, unknown>
  } catch { /* not JSON */ }
  if (!c || authData.length < 37) return "rejected: authenticator data too short or client data not JSON" // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
  const flags = authData[32]
  const counter = authData.readUInt32BE(33) // @note The counter is four bytes, big-endian: the most significant byte first.
  // @end

  // @step client
  if (c.type !== "webauthn.get") return "rejected: wrong type"
  if (c.challenge !== challenge.toString("base64url")) return "rejected: wrong challenge" // @note The challenge must be the one this server issued for this login, and not used before. Here it is a plain comparison; the lesson's exercise adds the use and expiry rules.
  if (typeof c.origin !== "string" || !ORIGINS.includes(c.origin)) return "rejected: origin not allowed" // @note An exact match against a list. Never startsWith, endsWith or "contains": https://shop.example.evil.test starts with the right text.
  if (c.crossOrigin === true) return "rejected: cross-origin use not expected"
  // @end

  // @step site
  if (!authData.subarray(0, 32).equals(sha256(RP_ID))) return "rejected: rpIdHash is for another site" // @note The first 32 bytes must be the SHA-256 of our own site ID. A passkey made for another site gives another hash.
  // @end

  // @step flags
  if (!(flags & 0x01)) return "rejected: user not present" // @note Bit 0, UP: someone touched the device.
  if (!(flags & 0x04)) return "rejected: user not verified" // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We require it here.
  if (flags & 0x10 && !(flags & 0x08)) return "rejected: backup flags impossible" // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, may be backed up) is set.
  // @end

  // @step signature
  const signed = Buffer.concat([authData, sha256(clientData)]) // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
  const key = createPublicKey({ key: Buffer.concat([SPKI_P256, PUBLIC_KEY]), format: "der", type: "spki" })
  let good = false
  try { good = ecdsaVerify("sha256", signed, key, signature) } catch { /* malformed signature */ } // @note The signature is DER (a wrapper of two integers), and verify hashes `signed` with SHA-256 itself. A malformed one may throw: that also means refuse.
  if (!good) return "rejected: bad signature"
  // @end

  // @step counter
  if ((counter !== 0 || stored !== 0) && counter <= stored) return "rejected: counter did not go up" // @note If either is nonzero, the new counter must be higher. Synced passkeys often send 0 every time, so 0 and 0 passes.
  return "accepted"
  // @end
}

// @step cases
console.log("signed bytes     :", AUTH_DATA.length + 32, "(37 authenticator data + 32 hash of client data)")
const fl = AUTH_DATA[32]
console.log(`flags            : 0x${fl.toString(16).padStart(2, "0")} UP=${fl & 1} UV=${(fl >> 2) & 1} BE=${(fl >> 3) & 1} BS=${(fl >> 4) & 1}`)
console.log(`counter          : ${AUTH_DATA.readUInt32BE(33)} (stored ${STORED_COUNTER})`)
const flipped = Buffer.from(SIGNATURE); flipped[flipped.length - 1] ^= 1
const otherSite = Buffer.from(AUTH_DATA); otherSite[0] ^= 1
const noUv = Buffer.from(AUTH_DATA); noUv[32] &= ~0x04
const cases: [string, string, Buffer, Buffer, Buffer, number][] = [
  ["genuine", CLIENT_DATA, AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["lookalike origin", CLIENT_DATA.replace("shop", "sh0p"), AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["wrong challenge", CLIENT_DATA, AUTH_DATA, SIGNATURE, Buffer.alloc(32), STORED_COUNTER],
  ["other site's hash", CLIENT_DATA, otherSite, SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["user not verified", CLIENT_DATA, noUv, SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["flipped signature", CLIENT_DATA, AUTH_DATA, flipped, CHALLENGE, STORED_COUNTER],
  ["empty signature", CLIENT_DATA, AUTH_DATA, Buffer.alloc(0), CHALLENGE, STORED_COUNTER],
  ["replayed counter", CLIENT_DATA, AUTH_DATA, SIGNATURE, CHALLENGE, 8],
  ["36-byte auth data", CLIENT_DATA, AUTH_DATA.subarray(0, 36), SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["empty auth data", CLIENT_DATA, Buffer.alloc(0), SIGNATURE, CHALLENGE, STORED_COUNTER],
  ["empty client data", "", AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER],
]
for (const [name, ...args] of cases) console.log(`${name.padEnd(17)}: ${verify(...args)}`)
// @end
