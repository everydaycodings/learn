// TLS 1.3 for the lesson (RFC 9846, which replaced RFC 8446): the key schedule, Finished, the record layer and the downgrade marker,
// run on the published trace of RFC 8448 section 3 ("Simple 1-RTT Handshake"). Built on lib/kdf.ts (HKDF), lib/sha256.ts, lib/hybrid.ts (X25519)
// and lib/modes.ts (AES-128-GCM). Teaching code, not constant-time. Bytes are lists of numbers 0..255.
import { sha256 } from "./sha256.ts"
import { extract, expand, hmacSha256, fromText, fromHex, toHex, type Bytes } from "./kdf.ts"
import { x25519, x25519Public } from "./hybrid.ts"
import { gcm, gcmOpen } from "./modes.ts"

export { fromText, fromHex, toHex, sha256, x25519, x25519Public, hmacSha256 }
export type { Bytes }

// ---- the running example: every value below is copied from RFC 8448 section 3 ----------------------------------
export const RFC8448 = {
  clientPriv: "49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005",
  clientPub: "99381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c",
  serverPriv: "b1580eeadf6dd589b8ef4f2d5652578cc810e9980191ec8d058308cea216a21e",
  serverPub: "c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f",
  clientHello: "010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001",
  serverHello: "020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304",
  encExt: "080000240022000a00140012001d00170018001901000101010201030104001c0002400100000000",
  cert: "0b0001b9000001b50001b0308201ac30820115a003020102020102300d06092a864886f70d01010b0500300e310c300a06035504031303727361301e170d3136303733303031323335395a170d3236303733303031323335395a300e310c300a0603550403130372736130819f300d06092a864886f70d010101050003818d0030818902818100b4bb498f8279303d980836399b36c6988c0c68de55e1bdb826d3901a2461eafd2de49a91d015abbc9a95137ace6c1af19eaa6af98c7ced43120998e187a80ee0ccb0524b1b018c3e0b63264d449a6d38e22a5fda430846748030530ef0461c8ca9d9efbfae8ea6d1d03e2bd193eff0ab9a8002c47428a6d35a8d88d79f7f1e3f0203010001a31a301830090603551d1304023000300b0603551d0f0404030205a0300d06092a864886f70d01010b05000381810085aad2a0e5b9276b908c65f73a7267170618a54c5f8a7b337d2df7a594365417f2eae8f8a58c8f8172f9319cf36b7fd6c55b80f21a03015156726096fd335e5e67f2dbf102702e608ccae6bec1fc63a42a99be5c3eb7107c3c54e9b9eb2bd5203b1c3b84e0a8b2f759409ba3eac9d91d402dcc0cc8f8961229ac9187b42b4de10000",
  certVerify: "0f000084080400805a747c5d88fa9bd2e55ab085a61015b7211f824cd484145ab3ff52f1fda8477b0b7abc90db78e2d33a5c141a078653fa6bef780c5ea248eeaaa785c4f394cab6d30bbe8d4859ee511f602957b15411ac027671459e46445c9ea58c181e818e95b8c3fb0bf3278409d3be152a3da5043e063dda65cdf5aea20d53dfacd42f74f3",
  clientAppRecord: "1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4",
  appPayload: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f3031",
} as const
const H = (k: keyof typeof RFC8448): Bytes => fromHex(RFC8448[k])
export const CLIENT_PRIV = H("clientPriv"), CLIENT_PUB = H("clientPub"), SERVER_PRIV = H("serverPriv"), SERVER_PUB = H("serverPub")
export const CLIENT_HELLO = H("clientHello"), SERVER_HELLO = H("serverHello"), ENCRYPTED_EXTENSIONS = H("encExt")
export const CERTIFICATE = H("cert"), CERTIFICATE_VERIFY = H("certVerify")

/** The messages of the handshake in order, as the transcript counts them (handshake type and length included, record headers not). */
export const MESSAGES: { name: string; who: "client" | "server"; bytes: Bytes }[] = [
  { name: "ClientHello", who: "client", bytes: CLIENT_HELLO },
  { name: "ServerHello", who: "server", bytes: SERVER_HELLO },
  { name: "EncryptedExtensions", who: "server", bytes: ENCRYPTED_EXTENSIONS },
  { name: "Certificate", who: "server", bytes: CERTIFICATE },
  { name: "CertificateVerify", who: "server", bytes: CERTIFICATE_VERIFY },
]
export const cat = (...parts: Bytes[]): Bytes => parts.flat()
export const HELLOS: Bytes = cat(CLIENT_HELLO, SERVER_HELLO) // ClientHello...ServerHello
export const UP_TO_CV: Bytes = cat(HELLOS, ENCRYPTED_EXTENSIONS, CERTIFICATE, CERTIFICATE_VERIFY)

// ---- HKDF-Expand-Label and Derive-Secret (RFC 9846 section 7.1) ------------------------------------------------
export const HASH_LEN = 32
export const ZERO: Bytes = new Array<number>(HASH_LEN).fill(0)
/** The HkdfLabel structure: two length bytes, "tls13 " + label with its length, then the context with its length. */
export function hkdfLabel(label: string, context: Bytes, length: number): Bytes {
  const full = fromText("tls13 " + label)
  return [length >> 8, length & 255, full.length, ...full, context.length, ...context]
}
export const expandLabel = (secret: Bytes, label: string, context: Bytes, length: number): Bytes => expand(secret, hkdfLabel(label, context, length), length)
export const deriveSecret = (secret: Bytes, label: string, messages: Bytes): Bytes => expandLabel(secret, label, sha256(messages), HASH_LEN)

export type Step = { id: string; how: string; value: Bytes }
export type Schedule = { steps: Step[]; get: (id: string) => Bytes }
/** The whole schedule of a 1-RTT handshake with no pre-shared key, in the order of the RFC's figure 5. `through` is ClientHello...server Finished. */
export function keySchedule(shared: Bytes, hellos: Bytes, through: Bytes): Schedule {
  const steps: Step[] = []
  const add = (id: string, how: string, value: Bytes) => (steps.push({ id, how, value }), value)
  const early = add("early", "HKDF-Extract(salt = 32 zero bytes, input = 32 zero bytes)", extract(ZERO, ZERO))
  const d1 = add("derived1", 'Derive-Secret(early, "derived", "")', deriveSecret(early, "derived", []))
  const hs = add("handshake", "HKDF-Extract(salt = derived1, input = the X25519 shared secret)", extract(d1, shared))
  add("c hs", 'Derive-Secret(handshake, "c hs traffic", ClientHello...ServerHello)', deriveSecret(hs, "c hs traffic", hellos))
  add("s hs", 'Derive-Secret(handshake, "s hs traffic", ClientHello...ServerHello)', deriveSecret(hs, "s hs traffic", hellos))
  const d2 = add("derived2", 'Derive-Secret(handshake, "derived", "")', deriveSecret(hs, "derived", []))
  const main = add("main", "HKDF-Extract(salt = derived2, input = 32 zero bytes)", extract(d2, ZERO))
  add("c ap", 'Derive-Secret(main, "c ap traffic", ClientHello...server Finished)', deriveSecret(main, "c ap traffic", through))
  add("s ap", 'Derive-Secret(main, "s ap traffic", ClientHello...server Finished)', deriveSecret(main, "s ap traffic", through))
  return { steps, get: (id) => steps.find((s) => s.id === id)!.value }
}
/** The working key and IV for a traffic secret (section 7.3). AES-128-GCM wants a 16-byte key and a 12-byte IV. */
export const trafficKeys = (secret: Bytes, keyLen = 16) => ({ key: expandLabel(secret, "key", [], keyLen), iv: expandLabel(secret, "iv", [], 12) })

/** The 32 bytes the server proves it knows: HMAC over the transcript hash, with a key derived from its handshake traffic secret (section 4.5.3). */
export const finishedKey = (baseKey: Bytes): Bytes => expandLabel(baseKey, "finished", [], HASH_LEN)
export const finishedVerify = (baseKey: Bytes, transcriptHash: Bytes): Bytes => hmacSha256(finishedKey(baseKey), transcriptHash)
export const sameBytes = (a: Bytes, b: Bytes) => a.length === b.length && a.reduce((d, x, i) => d | (x ^ b[i]), 0) === 0 // teaching code: not constant-time in JS

/** What the CertificateVerify signature covers (section 4.5.2): 64 spaces, a context string, a zero byte, the transcript hash. */
export const certVerifyContent = (hash: Bytes, server = true): Bytes =>
  [...new Array<number>(64).fill(0x20), ...fromText(`TLS 1.3, ${server ? "server" : "client"} CertificateVerify`), 0, ...hash]

// ---- the record layer (sections 5.2 and 5.3) --------------------------------------------------------------------
const be64 = (n: number): Bytes => [...[24, 16, 8, 0].map((s) => Math.floor(n / 2 ** 32) >>> s & 255), ...[24, 16, 8, 0].map((s) => (n >>> 0) >>> s & 255)] // n below 2^53
/** Nonce of one record: the sequence number, written as 8 bytes and padded on the left with zeros to the IV length, XORed with the IV. */
export const recordNonce = (iv: Bytes, seq: number): Bytes => iv.map((b, i) => (i >= iv.length - 8 ? b ^ be64(seq)[i - (iv.length - 8)] : b))
export const recordHeader = (bodyLen: number): Bytes => [23, 3, 3, bodyLen >> 8, bodyLen & 255]
/** Seal one record. The content type goes inside, after the content, with any zero padding; the header is the associated data. */
export function sealRecord(key: Bytes, iv: Bytes, seq: number, content: Bytes, type = 23, pad = 0): Bytes {
  const inner = [...content, type, ...new Array<number>(pad).fill(0)]
  const header = recordHeader(inner.length + 16)
  const { ct, tag } = gcm(inner, key, recordNonce(iv, seq), header)
  return [...header, ...ct, ...tag]
}
/** Open one record, or null when it does not check. Strips the padding: the type is the last byte that is not zero. */
export function openRecord(key: Bytes, iv: Bytes, seq: number, record: Bytes): { type: number; content: Bytes } | null {
  if (record.length < 5 + 1 + 16 || record[0] !== 23 || record[1] !== 3 || record[2] !== 3 || ((record[3] << 8) | record[4]) !== record.length - 5) return null
  const out = gcmOpen(record.slice(5, -16), record.slice(-16), key, recordNonce(iv, seq), record.slice(0, 5))
  if (!out) return null
  let i = out.length - 1
  while (i >= 0 && out[i] === 0) i--
  return i < 0 ? null : { type: out[i], content: out.slice(0, i) }
}

// ---- downgrade protection (section 4.2.3) ------------------------------------------------------------------------
export const DOWNGRADE_12: Bytes = fromText("DOWNGRD").concat([1]) // 44 4f 57 4e 47 52 44 01
export const DOWNGRADE_11: Bytes = fromText("DOWNGRD").concat([0])
export const randomEnds = (random: Bytes, mark: Bytes) => random.length === 32 && sameBytes(random.slice(24), mark)
/** What a TLS 1.3 client does with a ServerHello that picks an older version: abort when the server random carries a marker. */
export function clientAcceptsOlder(version: "1.2" | "1.1" | "1.0", random: Bytes): { ok: boolean; why: string } {
  if (randomEnds(random, DOWNGRADE_12) || randomEnds(random, DOWNGRADE_11)) return { ok: false, why: "the server random ends in DOWNGRD: a real TLS 1.3 server was pushed down to " + version + ", so abort with illegal_parameter" }
  return { ok: true, why: "no marker: the server really only speaks " + version }
}

// ---- the whole 1-RTT handshake from the client's private key and the server's public key ------------------------------
export type Run = {
  shared: Bytes; schedule: Schedule; hashHellos: Bytes; hashToCV: Bytes; serverFinished: Bytes; finishedMsg: Bytes
  through: Bytes; hashThrough: Bytes; sHsKeys: { key: Bytes; iv: Bytes }; cApKeys: { key: Bytes; iv: Bytes }; sApKeys: { key: Bytes; iv: Bytes }
}
export function runHandshake(clientPriv: Bytes = CLIENT_PRIV, serverPub: Bytes = SERVER_PUB): Run {
  const shared = x25519(clientPriv, serverPub)
  const first = keySchedule(shared, HELLOS, [])
  const hashToCV = sha256(UP_TO_CV)
  const serverFinished = finishedVerify(first.get("s hs"), hashToCV)
  const finishedMsg = [0x14, 0, 0, HASH_LEN, ...serverFinished] // type 20, a 3-byte length of 32, the verify data
  const through = cat(UP_TO_CV, finishedMsg)
  const schedule = keySchedule(shared, HELLOS, through)
  return {
    shared, schedule, hashHellos: sha256(HELLOS), hashToCV, serverFinished, finishedMsg, through, hashThrough: sha256(through),
    sHsKeys: trafficKeys(schedule.get("s hs")), cApKeys: trafficKeys(schedule.get("c ap")), sApKeys: trafficKeys(schedule.get("s ap")),
  }
}

// ---- 0-RTT replay (sections 2.3 and 8) ----------------------------------------------------------------------------
export type Defence = "none" | "once" | "safe-only"
/** One early-data request is sent and an attacker records it and sends `copies` more, byte for byte. Returns how many times the server acted on it. */
export function replayEarlyData(defence: Defence, method: "GET" | "POST", copies: number): number {
  let seen = false, acted = 0
  for (let i = 0; i <= copies; i++) {
    if (defence === "once" && seen) continue // every copy has the same fingerprint (a binder), so the second is recognised
    seen = true
    if (defence === "safe-only" && method !== "GET") continue // the server refuses early data for anything that changes state
    acted += 1
  }
  return acted
}
