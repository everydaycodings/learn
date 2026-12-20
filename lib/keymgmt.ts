// Key management for the lesson: envelope encryption (a data key for each file, locked by a main key), a key ring with
// versions, rewrapping, and the checks around retiring a version. Built on lib/modes.ts (AES-128-GCM). Teaching code, not
// constant-time. Every key in this file is a DEMO value written as readable text: a real key is random bytes.
import { gcm, gcmOpen, type Bytes } from "./modes.ts"
import { encrypt as aesBlock } from "./aes.ts"
import { fromHex, fromText, toHex } from "./hmac.ts"

export type { Bytes }
export { fromHex, fromText, toHex }

// ---- the running example: a photo-backup service with three customers ------------------------------------
export const KEK_V1: Bytes = fromText("kek-v1-demo-only") // main key (KEK), version 1. DEMO ONLY.
export const KEK_V2: Bytes = fromText("kek-v2-demo-only") // main key, version 2. DEMO ONLY.
export type Customer = "ana" | "ben" | "cy"
export const CUSTOMERS: Customer[] = ["ana", "ben", "cy"]
export const DEK: Record<Customer, Bytes> = { ana: fromText("dek-ana-demo-001"), ben: fromText("dek-ben-demo-002"), cy: fromText("dek-cy-demo-0003") } // data keys (DEKs). DEMO ONLY.
export const PHOTO: Record<Customer, string> = { ana: "sunrise on the beach", ben: "birthday cake, candles lit", cy: "mountain trail in fog" }
export const contextOf = (c: Customer) => `cust=${c};file=${CUSTOMERS.indexOf(c) + 1}`
/** Demo nonces: 12 bytes of readable text. A real nonce is random (or counted), never typed in. */
export const nonceFor = (kind: "wrap" | "data", n: number): Bytes => fromText(`${kind}nonce-${String(n).padStart(2, "0")}`)

// ---- sizes of a stored record ----------------------------------------------------------------------------
export const ID_LEN = 1, NONCE_LEN = 12, KEY_LEN = 16, TAG_LEN = 16
export const WRAPPED_LEN = NONCE_LEN + KEY_LEN + TAG_LEN // 44: the nonce, the locked data key, its tag
export const HEADER_LEN = ID_LEN + WRAPPED_LEN + NONCE_LEN // 57: everything before the locked file
export const MIN_RECORD = HEADER_LEN + TAG_LEN // 73: a record for an empty file

// ---- wrapping a data key under a main key ----------------------------------------------------------------
/** What is bound to the wrapped key: the main key's version and the context (who and which file). */
export const wrapAad = (keyId: number, context: string, bind = true): Bytes => (bind ? [keyId, ...fromText(context)] : [])
/** What is bound to the file: the context only. The key id is not in it, because rewrapping changes the id and must not touch the file. */
export const dataAad = (context: string, bind = true): Bytes => (bind ? fromText(context) : [])

/** nonce + locked key + tag: 44 bytes for a 16-byte data key. */
export function wrapKey(kek: Bytes, dek: Bytes, nonce: Bytes, aad: Bytes): Bytes {
  const { ct, tag } = gcm(dek, kek, nonce, aad)
  return [...nonce, ...ct, ...tag]
}
export function unwrapKey(kek: Bytes, wrapped: Bytes, aad: Bytes): Bytes | null {
  if (wrapped.length !== WRAPPED_LEN) return null
  return gcmOpen(wrapped.slice(NONCE_LEN, NONCE_LEN + KEY_LEN), wrapped.slice(NONCE_LEN + KEY_LEN), kek, wrapped.slice(0, NONCE_LEN), aad)
}

// ---- the key ring: versions, one primary ------------------------------------------------------------------
export type Ring = { keys: Record<number, Bytes>; primary: number }
export const ringOf = (...ids: [number, Bytes][]): Ring => ({ keys: Object.fromEntries(ids), primary: ids[0][0] })
export const RING_V1: Ring = ringOf([1, KEK_V1])
export const ids = (r: Ring) => Object.keys(r.keys).map(Number).sort((a, b) => a - b)
export const addKey = (r: Ring, id: number, key: Bytes): Ring => {
  if (id in r.keys) throw new Error(`version ${id} already exists`)
  return { ...r, keys: { ...r.keys, [id]: key } }
}
export const setPrimary = (r: Ring, id: number): Ring => {
  if (!(id in r.keys)) throw new Error(`version ${id} is not in the ring`)
  return { ...r, primary: id }
}
/** The version to use: new work goes to the primary, old records go to the version written in them. -1 when there is none. */
export function chooseKey(r: Ring, use: "write" | "read", id = 0): number {
  if (use === "write") return r.primary in r.keys ? r.primary : -1
  return id in r.keys ? id : -1
}
/** Safe to retire: not the primary, in the ring, and no stored record names it. */
export const canRetire = (r: Ring, id: number, used: number[]): boolean => id in r.keys && id !== r.primary && !used.includes(id)
export function retire(r: Ring, id: number, used: number[]): Ring {
  if (!(id in r.keys)) throw new Error(`version ${id} is not in the ring`)
  if (id === r.primary) throw new Error(`version ${id} is the primary`)
  if (used.includes(id)) throw new Error(`${used.filter((u) => u === id).length} records still use version ${id}`)
  const keys = { ...r.keys }
  delete keys[id]
  return { ...r, keys }
}

// ---- the stored record ------------------------------------------------------------------------------------
// [key id 1] [wrap nonce 12] [locked data key 16] [wrap tag 16] [file nonce 12] [locked file n] [file tag 16]
export type Parsed = { keyId: number; wrapped: Bytes; dataNonce: Bytes; ct: Bytes; tag: Bytes }
export function parseRecord(rec: Bytes): Parsed | null {
  if (rec.length < MIN_RECORD) return null
  return { keyId: rec[0], wrapped: rec.slice(ID_LEN, ID_LEN + WRAPPED_LEN), dataNonce: rec.slice(ID_LEN + WRAPPED_LEN, HEADER_LEN), ct: rec.slice(HEADER_LEN, rec.length - TAG_LEN), tag: rec.slice(rec.length - TAG_LEN) }
}
export const keyIdOf = (rec: Bytes): number => rec[0]

export type Plan = { dek: Bytes; plaintext: Bytes; context: string; wrapNonce: Bytes; dataNonce: Bytes }
export function seal(r: Ring, p: Plan, bind = true): Bytes {
  const id = chooseKey(r, "write")
  if (id < 0) throw new Error("no primary key")
  const wrapped = wrapKey(r.keys[id], p.dek, p.wrapNonce, wrapAad(id, p.context, bind))
  const { ct, tag } = gcm(p.plaintext, p.dek, p.dataNonce, dataAad(p.context, bind))
  return [id, ...wrapped, ...p.dataNonce, ...ct, ...tag]
}
export type Opened = { ok: true; plaintext: Bytes; dek: Bytes } | { ok: false; why: string }
export function open(r: Ring, rec: Bytes, context: string, bind = true): Opened {
  const p = parseRecord(rec)
  if (!p) return { ok: false, why: "too short to be a record" }
  const id = chooseKey(r, "read", p.keyId)
  if (id < 0) return { ok: false, why: `key version ${p.keyId} is not in the ring` }
  const dek = unwrapKey(r.keys[id], p.wrapped, wrapAad(p.keyId, context, bind))
  if (!dek) return { ok: false, why: "the wrapped key was rejected" }
  const plaintext = gcmOpen(p.ct, p.tag, dek, p.dataNonce, dataAad(context, bind))
  return plaintext ? { ok: true, plaintext, dek } : { ok: false, why: "the file was rejected" }
}
/** Cheap: unwrap the data key with the old version and wrap it again under the primary. The locked file does not change. */
export function rewrap(r: Ring, rec: Bytes, context: string, wrapNonce: Bytes, bind = true): Bytes | { error: string } {
  const p = parseRecord(rec)
  const o = open(r, rec, context, bind)
  if (!p || !o.ok) return { error: o.ok ? "too short to be a record" : o.why }
  const id = chooseKey(r, "write")
  if (id < 0) return { error: "no primary key" }
  const wrapped = wrapKey(r.keys[id], o.dek, wrapNonce, wrapAad(id, context, bind))
  return [id, ...wrapped, ...p.dataNonce, ...p.ct, ...p.tag]
}

/** The demo store: one record per customer, written under the ring's primary. */
export function demoStore(r: Ring = RING_V1, first = 1): Record<Customer, Bytes> {
  return Object.fromEntries(CUSTOMERS.map((c, i) => [c, seal(r, { dek: DEK[c], plaintext: fromText(PHOTO[c]), context: contextOf(c), wrapNonce: nonceFor("wrap", first + i), dataNonce: nonceFor("data", first + i) })])) as Record<Customer, Bytes>
}
export const asText = (b: Bytes) => String.fromCharCode(...b)

// ---- what one stolen thing exposes -------------------------------------------------------------------------
export type Layout = { wrapped: boolean; mainOnDisk: boolean }
export type Robbed = "disk" | "safe" | "both"
/** Rob a place and really try to read the files with what was found. Data keys that are not wrapped sit beside each file. */
export function exposure(l: Layout, robbed: Robbed): { owner: Customer; readable: boolean; text: string }[] {
  const store = demoStore()
  const gotDisk = robbed !== "safe", gotSafe = robbed !== "disk"
  const mainKey = (l.mainOnDisk ? gotDisk : gotSafe) ? RING_V1 : { keys: {}, primary: 1 }
  return CUSTOMERS.map((c) => {
    if (!gotDisk) return { owner: c, readable: false, text: "" } // a key without the files opens nothing
    if (!l.wrapped) {
      const p = parseRecord(store[c])!
      const t = gcmOpen(p.ct, p.tag, DEK[c], p.dataNonce, dataAad(contextOf(c)))
      return { owner: c, readable: !!t, text: t ? asText(t) : "" }
    }
    const o = open(mainKey, store[c], contextOf(c))
    return { owner: c, readable: o.ok, text: o.ok ? asText(o.plaintext) : "" }
  })
}

// ---- limits ---------------------------------------------------------------------------------------------------
/** log2 of the chance that n random nonces of this many bits contain a repeat, by the usual estimate n(n-1)/2 over 2^bits (about n^2/2). */
export const log2Repeat = (log2n: number, bits = 96) => 2 * log2n - 1 - bits
export const GCM_LIMIT_LOG2 = 32 // NIST SP 800-38D section 8.3: at most 2^32 invocations under one key with random nonces
export const daysToLimit = (perSecond: number) => 2 ** GCM_LIMIT_LOG2 / perSecond / 86400

// ---- RFC 3394 AES key wrap (encrypt direction), for comparison -----------------------------------------------
export function aesKeyWrap(kek: Bytes, key: Bytes): Bytes {
  const n = key.length / 8
  let a: Bytes = Array<number>(8).fill(0xa6)
  const r: Bytes[] = Array.from({ length: n }, (_, i) => key.slice(8 * i, 8 * i + 8))
  for (let j = 0; j < 6; j++)
    for (let i = 1; i <= n; i++) {
      const b = aesBlock([...a, ...r[i - 1]], kek)
      const t = n * j + i
      a = b.slice(0, 8).map((x, k) => (k >= 4 ? x ^ ((t >>> (8 * (7 - k))) & 255) : x))
      r[i - 1] = b.slice(8)
    }
  return [...a, ...r.flat()]
}

// ---- the break-it lab: a writer fleet, a reader fleet, and the order of the steps -------------------------------
export type Op = "addReaders" | "addWriters" | "primary" | "rewrap" | "upload" | "retireReaders" | "retireWriters"
export type Entry = { rec: Bytes; context: string }
export type Lab = { writers: Ring; readers: Ring; store: Record<string, Entry>; n: number; log: string[] }
export function labStart(): Lab {
  const store = demoStore()
  return { writers: RING_V1, readers: RING_V1, n: 3, log: [], store: Object.fromEntries(CUSTOMERS.map((c) => [c, { rec: store[c], context: contextOf(c) }])) }
}
const drop = (r: Ring, id: number): Ring => { const keys = { ...r.keys }; delete keys[id]; return { ...r, keys } }
export const LAB_TEXT: Record<Op, string> = {
  addReaders: "Add v2 to the readers", addWriters: "Add v2 to the writers", primary: "Make v2 the primary on the writers", rewrap: "Rewrap every old record",
  upload: "A customer uploads a new file", retireReaders: "Remove v1 from the readers", retireWriters: "Remove v1 from the writers",
}
/** One step. A step that cannot work says so in the log and changes nothing. Removing a version is not checked: that is the mistake being shown. */
export function labDo(l: Lab, op: Op): Lab {
  const done = (patch: Partial<Lab>, note = ""): Lab => ({ ...l, ...patch, log: [...l.log, `${LAB_TEXT[op]}${note ? ": " + note : ""}`] })
  switch (op) {
    case "addReaders": return 2 in l.readers.keys ? done({}, "already there") : done({ readers: addKey(l.readers, 2, KEK_V2) })
    case "addWriters": return 2 in l.writers.keys ? done({}, "already there") : done({ writers: addKey(l.writers, 2, KEK_V2) })
    case "primary": return 2 in l.writers.keys ? done({ writers: setPrimary(l.writers, 2) }) : done({}, "the writers do not have v2 yet, nothing changed")
    case "retireReaders": return done({ readers: drop(l.readers, 1) })
    case "retireWriters": return done({ writers: drop(l.writers, 1), }, l.writers.primary === 1 ? "v1 was still the primary" : "")
    case "upload": {
      const n = l.n + 1
      const context = `cust=ana;file=${n}`
      if (chooseKey(l.writers, "write") < 0) return done({}, "the writers have no primary key, the upload failed")
      const rec = seal(l.writers, { dek: fromText(`dek-new-demo-${String(n).padStart(3, "0")}`), plaintext: fromText(`new photo ${n}`), context, wrapNonce: nonceFor("wrap", n), dataNonce: nonceFor("data", n) })
      return done({ n, store: { ...l.store, [`file ${n}`]: { rec, context } } }, `written under v${rec[0]}`)
    }
    case "rewrap": {
      let n = l.n, bad = 0
      const store = { ...l.store }
      for (const [name, e] of Object.entries(l.store)) {
        if (keyIdOf(e.rec) === l.writers.primary) continue
        const out = rewrap(l.writers, e.rec, e.context, nonceFor("wrap", 10 + ++n))
        if (Array.isArray(out)) store[name] = { ...e, rec: out }
        else bad++
      }
      return done({ store, n }, bad ? `${bad} records could not be rewrapped, the writers cannot open them` : "")
    }
  }
}
/** The readers try every stored record. */
export const labReport = (l: Lab) => Object.entries(l.store).map(([name, e]) => {
  const o = open(l.readers, e.rec, e.context)
  return { name, keyId: keyIdOf(e.rec), opens: o.ok, why: o.ok ? "" : o.why }
})
