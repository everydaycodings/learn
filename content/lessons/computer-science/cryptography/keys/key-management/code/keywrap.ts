// Envelope encryption around AES-GCM: a stored record, a key ring, rewrapping and the retire check.
// The platform supplies AES-GCM (node:crypto). Everything around it is written here.
// Every key and nonce below is a DEMO value written as readable text. A real key is random bytes.
import { createCipheriv, createDecipheriv } from "node:crypto"

const NONCE = 12, KEY = 16, TAG = 16
const WRAPPED = NONCE + KEY + TAG // 44 bytes: nonce, locked data key, tag
const HEADER = 1 + WRAPPED + NONCE // 57 bytes before the locked file
type Ring = { primary: number; keys: Map<number, Buffer> }

// @step aead
function seal(key: Buffer, nonce: Buffer, aad: Buffer, data: Buffer): Buffer {
  const c = createCipheriv("aes-128-gcm", key, nonce)
  c.setAAD(aad)
  return Buffer.concat([c.update(data), c.final(), c.getAuthTag()]) // @note The locked bytes with the 16-byte tag on the end.
}

function unseal(key: Buffer, nonce: Buffer, aad: Buffer, locked: Buffer): Buffer | null {
  try {
    const d = createDecipheriv("aes-128-gcm", key, nonce)
    d.setAAD(aad)
    d.setAuthTag(locked.subarray(locked.length - TAG))
    return Buffer.concat([d.update(locked.subarray(0, locked.length - TAG)), d.final()])
  } catch {
    return null // @note A wrong key, nonce or associated data, or one changed byte, all end here. Nothing is returned.
  }
}
// @end

// @step wrap
const wrapAad = (keyId: number, context: string) => Buffer.concat([Buffer.from([keyId]), Buffer.from(context)]) // @note The key version and the context are bound to the wrapped key.
const dataAad = (context: string) => Buffer.from(context) // @note The file is bound to its context only. The version is left out, because rewrapping changes it and must not touch the file.
const wrapKey = (kek: Buffer, keyId: number, context: string, dek: Buffer, nonce: Buffer) => Buffer.concat([nonce, seal(kek, nonce, wrapAad(keyId, context), dek)]) // @note The nonce is stored in front: 12 + 16 + 16 = 44 bytes.
const unwrapKey = (kek: Buffer, keyId: number, context: string, wrapped: Buffer) => unseal(kek, wrapped.subarray(0, NONCE), wrapAad(keyId, context), wrapped.subarray(NONCE))
// @end

// @step ring
function chooseKey(ring: Ring, use: "write" | "read", keyId = 0): number {
  if (use === "write") return ring.keys.has(ring.primary) ? ring.primary : -1 // @note New work always goes to the primary. A version that was only added is not the primary.
  return ring.keys.has(keyId) ? keyId : -1 // @note Old records go to the version written inside them.
}

const canRetire = (ring: Ring, keyId: number, used: number[]) => ring.keys.has(keyId) && keyId !== ring.primary && !used.includes(keyId) // @note Three reasons to say no: not held, still primary, or a record still names it.
// @end

// @step record
function sealRecord(ring: Ring, dek: Buffer, plaintext: Buffer, context: string, wrapNonce: Buffer, dataNonce: Buffer): Buffer {
  const keyId = chooseKey(ring, "write")
  const wrapped = wrapKey(ring.keys.get(keyId)!, keyId, context, dek, wrapNonce)
  return Buffer.concat([Buffer.from([keyId]), wrapped, dataNonce, seal(dek, dataNonce, dataAad(context), plaintext)]) // @note Stored as key id, wrapped key, file nonce, locked file with its tag.
}

function parseRecord(rec: Buffer) {
  if (rec.length < HEADER + TAG) return null
  return { keyId: rec[0], wrapped: rec.subarray(1, 1 + WRAPPED), dataNonce: rec.subarray(1 + WRAPPED, HEADER), locked: rec.subarray(HEADER) } // @note Key id, wrapped key, file nonce, and the locked file with its tag.
}

function openRecord(ring: Ring, rec: Buffer, context: string): { plaintext?: Buffer; why?: string } {
  const p = parseRecord(rec)
  if (!p) return { why: "too short to be a record" }
  if (chooseKey(ring, "read", p.keyId) < 0) return { why: `key version ${p.keyId} is not in the ring` }
  const dek = unwrapKey(ring.keys.get(p.keyId)!, p.keyId, context, p.wrapped)
  if (!dek) return { why: "the wrapped key was rejected" }
  const plaintext = unseal(dek, p.dataNonce, dataAad(context), p.locked)
  return plaintext ? { plaintext } : { why: "the file was rejected" }
}
// @end

// @step rewrap
function rewrap(ring: Ring, rec: Buffer, context: string, wrapNonce: Buffer): Buffer | null {
  if (!openRecord(ring, rec, context).plaintext) return null // @note Opening first proves the record is genuine and the context is right.
  const p = parseRecord(rec)!
  const dek = unwrapKey(ring.keys.get(p.keyId)!, p.keyId, context, p.wrapped)!
  const newId = chooseKey(ring, "write")
  const newWrapped = wrapKey(ring.keys.get(newId)!, newId, context, dek, wrapNonce) // @note Only the small wrapped key is made again, under the primary and with a new nonce.
  return Buffer.concat([Buffer.from([newId]), newWrapped, p.dataNonce, p.locked]) // @note The locked file is copied untouched: no file is read or rewritten.
}
// @end

// @step demo
const KEK_V1 = Buffer.from("kek-v1-demo-only"), KEK_V2 = Buffer.from("kek-v2-demo-only") // @note DEMO ONLY. Readable text so you can see them. Real keys are random.
const DEK = { ana: Buffer.from("dek-ana-demo-001"), ben: Buffer.from("dek-ben-demo-002"), cy: Buffer.from("dek-cy-demo-0003") }
const PHOTO = { ana: "sunrise on the beach", ben: "birthday cake, candles lit", cy: "mountain trail in fog" }
const CONTEXT = { ana: "cust=ana;file=1", ben: "cust=ben;file=2", cy: "cust=cy;file=3" }
const nonce = (kind: string, n: number) => Buffer.from(`${kind}nonce-${String(n).padStart(2, "0")}`) // @note DEMO nonces, so every language prints the same bytes. Real nonces are random.

const v1: Ring = { primary: 1, keys: new Map([[1, KEK_V1]]) }
const both: Ring = { primary: 2, keys: new Map([[1, KEK_V1], [2, KEK_V2]]) }
const names = ["ana", "ben", "cy"] as const
const records = Object.fromEntries(names.map((c, i) => [c, sealRecord(v1, DEK[c], Buffer.from(PHOTO[c]), CONTEXT[c], nonce("wrap", i + 1), nonce("data", i + 1))])) as Record<(typeof names)[number], Buffer>

const ana = records.ana
console.log("ana record       :", ana.toString("hex"))
console.log("ana opens        :", openRecord(v1, ana, CONTEXT.ana).plaintext!.toString())
console.log(`in ben's slot    : rejected (${openRecord(v1, ana, CONTEXT.ben).why})`) // @note The same bytes, read as Ben's file. The context is bound to the wrapped key, so it is refused.
const ana2 = rewrap(both, ana, CONTEXT.ana, nonce("wrap", 11))!
console.log("ana rewrapped    :", ana2.toString("hex"))
console.log("locked file same :", ana2.subarray(HEADER).equals(ana.subarray(HEADER)) ? "yes" : "no")
console.log(`v1 key on it     : rejected (${openRecord(v1, ana2, CONTEXT.ana).why})`) // @note The old main key alone cannot open a record that now names version 2.
let used = [ana2, records.ben, records.cy].map((r) => r[0])
console.log(`retire v1 now    : ${canRetire(both, 1, used) ? "yes" : "no"}, ${used.filter((u) => u === 1).length} records still use it`) // @note Two records still name version 1.
used = [ana2, rewrap(both, records.ben, CONTEXT.ben, nonce("wrap", 12))!, rewrap(both, records.cy, CONTEXT.cy, nonce("wrap", 13))!].map((r) => r[0])
console.log("retire v1 later  :", canRetire(both, 1, used) ? "yes, no record names it" : "no")
// @end
