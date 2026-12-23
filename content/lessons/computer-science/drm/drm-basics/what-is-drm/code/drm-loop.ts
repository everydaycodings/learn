// A toy DRM loop: encrypt a film once, a license server that wraps the content key for one device, and a CDM that unwraps it.
// This is a toy of our own. Real license formats differ, and some are not public. The keys are made-up demo values.
import { createCipheriv, createDecipheriv } from "node:crypto"

const hex = (h: string) => Buffer.from(h, "hex")
const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
const CONTENT_KEY = hex("8a2f2a112c8b2bb32350df1dc6e93ae1")
const IV = hex("f0e1d2c3b4a59687")
const RENTAL_ENDS = 7 // the last day a license lets the film play
const DEVICES: Record<string, Buffer> = { // the license server knows each device's secret key
  "alice-phone": hex("0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6"),
  "bob-tv": hex("9f8e7d6c5b4a39281706f5e4d3c2b1a0"),
}
const ENTITLED: Record<string, string[]> = { alice: [KEY_ID], bob: [] } // who has paid for which key ID
const A6 = hex("a6a6a6a6a6a6a6a6")

// @step film
function ctr(key: Buffer, iv: Buffer, data: Buffer): Buffer {
  const c = createCipheriv("aes-128-ctr", key, Buffer.concat([iv, Buffer.alloc(8)])) // @note The counter block is the 8-byte IV, then an 8-byte counter that starts at 0.
  return Buffer.concat([c.update(data), c.final()]) // @note Counter mode makes a stream of bytes and XORs it with the data. Running it again with the same key and IV undoes it.
}
// @end

const wrap = (kek: Buffer, data: Buffer) => { const c = createCipheriv("id-aes128-wrap", kek, A6); return Buffer.concat([c.update(data), c.final()]) }
const unwrap = (kek: Buffer, data: Buffer): Buffer | null => {
  try { const c = createDecipheriv("id-aes128-wrap", kek, A6); return Buffer.concat([c.update(data), c.final()]) } catch { return null }
}

// @step server
function issueLicense(user: string, device: string, keyId: string): [Buffer | null, string] {
  if (!(ENTITLED[user] ?? []).includes(keyId)) return [null, "not entitled"] // @note Entitlement comes first: no payment, no license, whatever the device.
  if (!(device in DEVICES)) return [null, "unknown device"] // @note A key can only be wrapped for a device the server knows a secret for.
  const end = Buffer.alloc(8)
  end.writeBigUInt64BE(BigInt(RENTAL_ENDS))
  const payload = Buffer.concat([CONTENT_KEY, end]) // @note The rule travels inside the wrapped data, so editing it breaks the check.
  return [wrap(DEVICES[device], payload), ""] // @note AES key wrap (RFC 3394): 24 bytes in, 32 bytes out. Only the device key opens it.
}
// @end

// @step cdm
function cdmOpen(deviceKey: Buffer, license: Buffer, today: number): [Buffer | null, string] {
  const payload = unwrap(deviceKey, license) // @note Unwrap checks an 8-byte value on the way out. A wrong key or an edited license fails here.
  if (!payload) return [null, "unwrap check failed"]
  if (today > Number(payload.readBigUInt64BE(16))) return [null, "license expired"] // @note The CDM, not the player, enforces the rule.
  return [payload.subarray(0, 16), ""] // @note The content key stays inside the CDM. In this toy that is only a promise; real CDMs get help from the system.
}
// @end

// @step play
function play(user: string, device: string, today: number, film: Buffer, cdmDevice = device): string {
  const [license, why] = issueLicense(user, device, KEY_ID) // @note The player found the key ID in the file and asks the server for a license.
  if (!license) return "refused, " + why
  const [key, why2] = cdmOpen(DEVICES[cdmDevice], license, today)
  if (!key) return "refused, " + why2
  return 'plays "' + ctr(key, IV, film).toString() + '"' // @note The CDM decrypts and the screen shows the frames.
}
// @end

const show = (label: string, text: string) => console.log(label.padEnd(24) + ": " + text)

show("key wrap test", wrap(Buffer.from(Array.from({ length: 16 }, (_, i) => i)), hex("00112233445566778899aabbccddeeff")).toString("hex")) // RFC 3394 section 4.1
const film = ctr(CONTENT_KEY, IV, Buffer.from("Lighthouse, frame 1"))
show("key ID", KEY_ID)
show("encrypted film", film.toString("hex"))
const lic = issueLicense("alice", "alice-phone", KEY_ID)[0]!
show("alice, phone (license)", lic.length + " bytes " + lic.toString("hex"))
show("alice, phone", play("alice", "alice-phone", 3, film))
show("mallory, phone", play("mallory", "alice-phone", 3, film))
show("alice, old laptop", play("alice", "old-laptop", 3, film))
show("copy on bob's tv", play("alice", "alice-phone", 3, film, "bob-tv"))
show("alice, phone, day 9", play("alice", "alice-phone", 9, film))

// @step limit
const holder = unwrap(DEVICES["alice-phone"], lic)!.subarray(0, 16) // @note Anyone who holds the device key can do exactly what the CDM does.
show("device key holder", holder.toString("hex") + ' plays "' + ctr(holder, IV, film).toString() + '"')
// @end
