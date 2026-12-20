// A small key ring for envelope encryption, with real random keys: encrypt, open, rotate, rewrap, retire.
// AES-GCM and the random bytes come from node:crypto. Run it: every attack at the end must print "rejected".
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const NONCE = 12, KEY = 16, TAG = 16
const WRAPPED = NONCE + KEY + TAG
const HEADER = 1 + WRAPPED + NONCE

function locked(key: Buffer, aad: Buffer, data: Buffer): Buffer {
  const nonce = randomBytes(NONCE) // @note A fresh random nonce for every call. Safe up to 2^32 calls under one key (NIST SP 800-38D).
  const c = createCipheriv("aes-128-gcm", key, nonce)
  c.setAAD(aad)
  return Buffer.concat([nonce, c.update(data), c.final(), c.getAuthTag()])
}

function unlocked(key: Buffer, aad: Buffer, blob: Buffer): Buffer | null {
  try {
    const d = createDecipheriv("aes-128-gcm", key, blob.subarray(0, NONCE))
    d.setAAD(aad)
    d.setAuthTag(blob.subarray(blob.length - TAG))
    return Buffer.concat([d.update(blob.subarray(NONCE, blob.length - TAG)), d.final()]) // @note The tag is checked first. Nothing comes back if it fails.
  } catch {
    return null
  }
}

const id = (b: number) => Buffer.from([b])

// @step ring
class KeyRing {
  keys = new Map<number, Buffer>([[1, randomBytes(KEY)]]) // @note In production the main keys live in a KMS or HSM and never reach this process. Here they are random bytes in memory.
  primary = 1
  ids = () => [...this.keys.keys()].sort((a, b) => a - b)
  // @end

  // @step encrypt
  encrypt(context: string, plaintext: Buffer): Buffer {
    const dek = randomBytes(KEY) // @note A new data key for every file, from the operating system's generator.
    const wrapped = locked(this.keys.get(this.primary)!, Buffer.concat([id(this.primary), Buffer.from(context)]), dek) // @note The key id and the context are bound to the wrapped key.
    return Buffer.concat([id(this.primary), wrapped, locked(dek, Buffer.from(context), plaintext)]) // @note Key id, wrapped key, then the file with its own nonce and tag.
  }
  // @end

  // @step decrypt
  decrypt(context: string, record: Buffer): { plaintext?: Buffer; why?: string } {
    if (record.length < HEADER + TAG) return { why: "too short to be a record" }
    const keyId = record[0]
    const kek = this.keys.get(keyId)
    if (!kek) return { why: `key version ${keyId} is not in the ring` } // @note A retired version is gone. The record names it, the ring cannot help.
    const dek = unlocked(kek, Buffer.concat([id(keyId), Buffer.from(context)]), record.subarray(1, 1 + WRAPPED))
    if (!dek) return { why: "the wrapped key was rejected" }
    const plaintext = unlocked(dek, Buffer.from(context), record.subarray(1 + WRAPPED))
    return plaintext ? { plaintext } : { why: "the file was rejected" }
  }
  // @end

  // @step rotate
  addKey(): number {
    const version = Math.max(...this.keys.keys()) + 1
    this.keys.set(version, randomBytes(KEY)) // @note Adding a key changes nothing yet: the primary is still the old one.
    return version
  }

  makePrimary(version: number) {
    if (!this.keys.has(version)) throw new Error("no such version")
    this.primary = version // @note From now on new files use this version. Old ones still open with the version written in them.
  }

  rewrap(context: string, record: Buffer): Buffer {
    const keyId = record[0]
    const dek = unlocked(this.keys.get(keyId)!, Buffer.concat([id(keyId), Buffer.from(context)]), record.subarray(1, 1 + WRAPPED))
    if (!dek) throw new Error(this.decrypt(context, record).why)
    const wrapped = locked(this.keys.get(this.primary)!, Buffer.concat([id(this.primary), Buffer.from(context)]), dek) // @note Only the small data key is wrapped again. The file bytes are not touched.
    return Buffer.concat([id(this.primary), wrapped, record.subarray(1 + WRAPPED)])
  }

  retire(version: number, records: Buffer[]) {
    const users = records.filter((r) => r[0] === version).length
    if (version === this.primary || !this.keys.has(version) || users) throw new Error(users ? `${users} records still use it` : "not retirable") // @note Never remove a version while something is stored under it.
    this.keys.delete(version)
  }
}
// @end

// @step demo
const ring = new KeyRing()
const files: Record<string, [string, string]> = {
  ana: ["cust=ana;file=1", "sunrise on the beach"],
  ben: ["cust=ben;file=2", "birthday cake, candles lit"],
  cy: ["cust=cy;file=3", "mountain trail in fog"],
  "ana 2": ["cust=ana;file=4", "sunrise again"],
}
const ctx = (name: string) => files[name][0]
const enc = (name: string) => ring.encrypt(files[name][0], Buffer.from(files[name][1]))
const store: Record<string, Buffer> = Object.fromEntries(["ana", "ben", "cy"].map((n) => [n, enc(n)]))
for (const [name, record] of Object.entries(store)) console.log(`${("sealed " + name).padEnd(19)}: ${record.length} bytes, key id ${record[0]}`)
console.log("two seals differ   :", enc("ana").equals(store.ana) ? "no" : "yes") // @note Same file, same key, different bytes: the nonces are fresh.
console.log("ana opens          :", ring.decrypt(ctx("ana"), store.ana).plaintext!.toString())
const backup = store.ana // @note A copy that a backup system took before the rotation.

const version = ring.addKey()
ring.makePrimary(version)
console.log(`${("rotate to v" + version).padEnd(19)}: ring holds [${ring.ids().join(", ")}], primary ${ring.primary}`)
console.log("old ana still opens:", ring.decrypt(ctx("ana"), store.ana).plaintext ? "yes" : "no")
store["ana 2"] = enc("ana 2")
console.log("new upload key id  :", store["ana 2"][0])
try {
  ring.retire(1, Object.values(store))
} catch (e) {
  console.log("retire v1 now      : refused,", (e as Error).message) // @note The guard from the exercises. Three files still name version 1.
}

const before = Object.fromEntries(Object.entries(store).map(([n, r]) => [n, r.subarray(HEADER)]))
const moved = Object.keys(store).filter((n) => store[n][0] !== ring.primary)
for (const name of moved) store[name] = ring.rewrap(ctx(name), store[name])
const same = Object.keys(store).every((n) => store[n].subarray(HEADER).equals(before[n]))
console.log(`rewrapped          : ${moved.length} records, key ids now [${[...new Set(Object.values(store).map((r) => r[0]))].sort().join(", ")}], locked files unchanged: ${same ? "yes" : "no"}`)

console.log("-- attacks that must fail --")
const { ana, ben } = store
const verdict = (why?: string) => `rejected (${why})`
console.log("moved to ben's slot:", verdict(ring.decrypt(ctx("ben"), ana).why)) // @note Ana's whole record read as Ben's file. The context bound to the wrapped key does not match.
console.log("key id edited to 1 :", verdict(ring.decrypt(ctx("ana"), Buffer.concat([id(1), ana.subarray(1)])).why)) // @note A different version is chosen, and the wrong main key cannot unwrap.
const flipped = Buffer.from(ana)
flipped[HEADER] ^= 1
console.log("one bit flipped    :", verdict(ring.decrypt(ctx("ana"), flipped).why))
console.log("ben's key in ana   :", verdict(ring.decrypt(ctx("ana"), Buffer.concat([ana.subarray(0, 1), ben.subarray(1, 1 + WRAPPED), ana.subarray(1 + WRAPPED)])).why)) // @note A wrapped key swapped in from another customer's record.

ring.retire(1, Object.values(store))
console.log(`retire v1          : done, ring holds [${ring.ids().join(", ")}]`)
console.log("old backup of ana  :", verdict(ring.decrypt(ctx("ana"), backup).why)) // @note A backup older than the rotation needs the version you just retired. A restore test would have caught this.
// @end
