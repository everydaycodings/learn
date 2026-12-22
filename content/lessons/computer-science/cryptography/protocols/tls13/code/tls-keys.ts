// TLS 1.3 key schedule, recomputed from the published trace in RFC 8448 section 3 ("Simple 1-RTT Handshake"). Node 24 built-ins only.
// Run with: node tls-keys.ts
import { createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, diffieHellman } from "node:crypto"

const bytes = (hex: string) => Buffer.from(hex, "hex")

// @step inputs
const CLIENT_PRIVATE = bytes("49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005") // @note The client's X25519 private key from the RFC. A test value: never use it for anything real.
const SERVER_PUBLIC = bytes("c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f") // @note The server's key share, read from its ServerHello.
const CLIENT_HELLO = bytes("010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001") // @note The whole ClientHello message, 196 bytes, with its type and length at the front.
const SERVER_HELLO = bytes("020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304") // @note The whole ServerHello, 90 bytes.
const HASH_TO_CERT_VERIFY = bytes("edb7725fa7a3473b031ec8ef65a2485493900138a2b91291407d7951a06110ed") // @note SHA-256 of ClientHello through CertificateVerify. The server's Finished is a MAC over it.
const HASH_TO_SERVER_FINISHED = bytes("9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13") // @note SHA-256 of ClientHello through the server's Finished, as printed in the RFC. The application keys come from it.
const RECORD = bytes("1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4") // @note The first locked record the client sends after the handshake: 72 bytes.
// @end

// @step helpers
const sha256 = (b: Buffer) => createHash("sha256").update(b).digest()
const hmac256 = (key: Buffer, msg: Buffer) => createHmac("sha256", key).update(msg).digest()

function expandLabel(secret: Buffer, label: string, context: Buffer, length: number): Buffer {
  const full = Buffer.from("tls13 " + label)
  const info = Buffer.concat([Buffer.from([length >> 8, length & 255, full.length]), full, Buffer.from([context.length]), context]) // @note The HkdfLabel: the wanted length in two bytes, the label with "tls13 " in front, then the context, each with its own length byte.
  return hmac256(secret, Buffer.concat([info, Buffer.from([1])])).subarray(0, length) // @note HKDF-Expand for 32 bytes or fewer is a single HMAC over info plus the counter byte 1. Enough for everything here.
}

const deriveSecret = (secret: Buffer, label: string, transcriptHash: Buffer) => expandLabel(secret, label, transcriptHash, 32) // @note Derive-Secret is Expand-Label with the transcript hash as the context.
// @end

// @step shared
// Node wants keys in DER, so the raw 32 bytes get the fixed header of a PKCS#8 (private) or SPKI (public) X25519 key in front.
const priv = createPrivateKey({ key: Buffer.concat([bytes("302e020100300506032b656e04220420"), CLIENT_PRIVATE]), format: "der", type: "pkcs8" })
const peer = createPublicKey({ key: Buffer.concat([bytes("302a300506032b656e032100"), SERVER_PUBLIC]), format: "der", type: "spki" })
const shared = diffieHellman({ privateKey: priv, publicKey: peer })
console.log("shared:", shared.toString("hex")) // @note The same 32 bytes the server gets from its private key and the client's key share.
// @end

// @step handshake
const EMPTY = sha256(Buffer.alloc(0))
const early = hmac256(Buffer.alloc(32), Buffer.alloc(32)) // @note Extract with no pre-shared key: HMAC(salt = 32 zero bytes, input = 32 zero bytes).
const handshake = hmac256(deriveSecret(early, "derived", EMPTY), shared) // @note The shared secret enters here, as the Extract input. The salt is the previous secret, passed through "derived".
console.log("handshake secret:", handshake.toString("hex"))
const hellos = sha256(Buffer.concat([CLIENT_HELLO, SERVER_HELLO]))
const sHs = deriveSecret(handshake, "s hs traffic", hellos) // @note The label says which secret, and the hash of both hellos ties it to this conversation.
console.log("s hs traffic:", sHs.toString("hex"))
// @end

// @step traffic
const sKey = expandLabel(sHs, "key", Buffer.alloc(0), 16) // @note An AES-128 key: 16 bytes.
const sIv = expandLabel(sHs, "iv", Buffer.alloc(0), 12) // @note The static part of the nonce: 12 bytes.
console.log("s hs key:", sKey.toString("hex"))
console.log("s hs iv:", sIv.toString("hex"))
// @end

// @step finished
const finishedKey = expandLabel(sHs, "finished", Buffer.alloc(0), 32) // @note A separate key, so the Finished MAC never uses the traffic key itself.
const verifyData = hmac256(finishedKey, HASH_TO_CERT_VERIFY) // @note The server proves it knows the handshake secret and saw the same conversation.
console.log("server finished:", verifyData.toString("hex"))
// @end

// @step application
const main = hmac256(deriveSecret(handshake, "derived", EMPTY), Buffer.alloc(32)) // @note The second Extract has nothing new to add, so its input is 32 zero bytes.
console.log("main secret:", main.toString("hex"))
const cAp = deriveSecret(main, "c ap traffic", HASH_TO_SERVER_FINISHED)
const cKey = expandLabel(cAp, "key", Buffer.alloc(0), 16)
const cIv = expandLabel(cAp, "iv", Buffer.alloc(0), 12)
console.log("c ap traffic:", cAp.toString("hex"))
console.log("c ap key:", cKey.toString("hex"))
console.log("c ap iv:", cIv.toString("hex"))
// @end

// @step record
function openRecord(seq: number, rec: Buffer): Buffer | null {
  const nonce = Buffer.from(cIv)
  for (let i = 0; i < 8; i++) nonce[4 + i] ^= Math.floor(seq / 2 ** (56 - 8 * i)) & 255 // @note The record number, as 8 bytes padded on the left to 12, XORed into the IV.
  const d = createDecipheriv("aes-128-gcm", cKey, nonce)
  d.setAAD(rec.subarray(0, 5)) // @note The 5-byte header is authenticated but not encrypted. One flipped bit anywhere fails the tag.
  d.setAuthTag(rec.subarray(rec.length - 16))
  try {
    const inner = Buffer.concat([d.update(rec.subarray(5, rec.length - 16)), d.final()])
    let n = inner.length
    while (n > 0 && inner[n - 1] === 0) n-- // @note Padding is zeros, and the content type is the last byte that is not zero.
    return inner.subarray(0, n)
  } catch {
    return null
  }
}
const inner = openRecord(0, RECORD)!
console.log(`record 0: type ${inner[inner.length - 1]}, content ${inner.subarray(0, inner.length - 1).toString("hex")}`)
const tampered = Buffer.from(RECORD)
tampered[20] ^= 1
console.log("one bit flipped:", openRecord(0, tampered) ? "accepted" : "rejected")
console.log("sequence 1:", openRecord(1, RECORD) ? "accepted" : "rejected")
// @end
