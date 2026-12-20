// HPKE base mode (RFC 9180) built by hand from X25519, HMAC-SHA-256 and AES-128-GCM: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM.
// First it reproduces the RFC's appendix A.1.1 test vector, then it locks a fresh file for a fresh recipient and tries seven attacks.
import { createCipheriv, createDecipheriv, createHmac, createPrivateKey, createPublicKey, diffieHellman, randomBytes } from "node:crypto"

const be16 = (n: number) => Buffer.from([n >> 8, n & 255])
const KEM_SUITE = Buffer.concat([Buffer.from("KEM"), be16(0x0020)]) // DHKEM(X25519, HKDF-SHA256)
const SUITE = Buffer.concat([Buffer.from("HPKE"), be16(0x0020), be16(1), be16(1)]) // KEM, KDF (HKDF-SHA256), AEAD (AES-128-GCM)
const cat = (...p: (Buffer | Uint8Array)[]) => Buffer.concat(p)
const hmac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest()

// @step kdf
const extract = (salt: Buffer, ikm: Buffer) => hmac(salt.length ? salt : Buffer.alloc(32), ikm) // @note HKDF-Extract. An empty salt means 32 zero bytes.
const expand = (prk: Buffer, info: Buffer, n: number) => hmac(prk, cat(info, Buffer.from([1]))).subarray(0, n) // @note HKDF-Expand for one block. Every length used here is 32 bytes or less, so one block is enough.
const labeledExtract = (suite: Buffer, salt: Buffer, label: string, ikm: Buffer) =>
  extract(salt, cat(Buffer.from("HPKE-v1"), suite, Buffer.from(label), ikm)) // @note The name, version and suite go in front, so a key made for one purpose can never be mistaken for another.
const labeledExpand = (suite: Buffer, prk: Buffer, label: string, info: Buffer, n: number) =>
  expand(prk, cat(be16(n), Buffer.from("HPKE-v1"), suite, Buffer.from(label), info), n)
// @end

// @step kem
const PKCS8 = Buffer.from("302e020100300506032b656e04220420", "hex")
const SPKI = Buffer.from("302a300506032b656e032100", "hex")
const priv = (sk: Buffer) => createPrivateKey({ key: cat(PKCS8, sk), format: "der", type: "pkcs8" })
const pub = (pk: Buffer) => createPublicKey({ key: cat(SPKI, pk), format: "der", type: "spki" })
const publicOf = (sk: Buffer) => Buffer.from(createPublicKey(priv(sk)).export({ format: "der", type: "spki" }).subarray(-32))
const dh = (sk: Buffer, pk: Buffer) => diffieHellman({ privateKey: priv(sk), publicKey: pub(pk) }) // @note OpenSSL fails when the result is all zeros, as RFC 9180 section 7.1.4 demands.

function encap(skE: Buffer, pkR: Buffer): [Buffer, Buffer] {
  const enc = publicOf(skE) // @note enc is the throwaway public key. It travels with the message.
  const eaePrk = labeledExtract(KEM_SUITE, Buffer.alloc(0), "eae_prk", dh(skE, pkR))
  return [enc, labeledExpand(KEM_SUITE, eaePrk, "shared_secret", cat(enc, pkR), 32)] // @note The context is enc followed by the recipient's public key: both public keys are in the key.
}

function decap(enc: Buffer, skR: Buffer): Buffer {
  const eaePrk = labeledExtract(KEM_SUITE, Buffer.alloc(0), "eae_prk", dh(skR, enc))
  return labeledExpand(KEM_SUITE, eaePrk, "shared_secret", cat(enc, publicOf(skR)), 32)
}
// @end

// @step schedule
function keySchedule(sharedSecret: Buffer, info: Buffer): [Buffer, Buffer] {
  const pskIdHash = labeledExtract(SUITE, Buffer.alloc(0), "psk_id_hash", Buffer.alloc(0)) // @note Base mode has no pre-shared key, so this hashes the empty string.
  const infoHash = labeledExtract(SUITE, Buffer.alloc(0), "info_hash", info) // @note info is whatever the application wants bound to the key, such as a protocol name.
  const context = cat(Buffer.from([0]), pskIdHash, infoHash) // @note The first byte is the mode: 0 is base mode.
  const secret = labeledExtract(SUITE, sharedSecret, "secret", Buffer.alloc(0))
  return [labeledExpand(SUITE, secret, "key", context, 16), labeledExpand(SUITE, secret, "base_nonce", context, 12)]
}
// @end

// @step aead
function nonceFor(base: Buffer, seq: number): Buffer {
  const n = Buffer.from(base)
  n.writeUInt32BE((n.readUInt32BE(8) ^ seq) >>> 0, 8) // @note The base nonce XOR the message counter. Safe only because the key is new for every setup.
  return n
}

function seal(key: Buffer, base: Buffer, seq: number, aad: Buffer, pt: Buffer): Buffer {
  const c = createCipheriv("aes-128-gcm", key, nonceFor(base, seq))
  c.setAAD(aad)
  return cat(c.update(pt), c.final(), c.getAuthTag())
}

function open(key: Buffer, base: Buffer, seq: number, aad: Buffer, ct: Buffer): Buffer {
  const d = createDecipheriv("aes-128-gcm", key, nonceFor(base, seq))
  d.setAAD(aad)
  d.setAuthTag(ct.subarray(ct.length - 16))
  return cat(d.update(ct.subarray(0, ct.length - 16)), d.final()) // final() throws when the tag does not match
}
// @end

// @step vector
const hex = (s: string) => Buffer.from(s, "hex")
const SK_E = hex("52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736")
const SK_R = hex("4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8")
const INFO = hex("4f6465206f6e2061204772656369616e2055726e")
const PT = hex("4265617574792069732074727574682c20747275746820626561757479")
const ok = (b: boolean) => (b ? "ok" : "FAILED")
const [enc0, shared0] = encap(SK_E, publicOf(SK_R))
console.log("rfc 9180 A.1.1 enc            :", ok(enc0.toString("hex") === "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431"))
console.log("rfc 9180 A.1.1 shared secret  :", ok(shared0.toString("hex") === "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc"))
const [key0, base0] = keySchedule(shared0, INFO)
console.log("rfc 9180 A.1.1 key and nonce  :", ok(key0.toString("hex") + base0.toString("hex") === "4531685d41d65f03dc48f6b8302c05b056d890e5accaaf011cff4b7d"))
const cts0 = ["f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"]
console.log("rfc 9180 A.1.1 ciphertexts    :", ok(cts0.every((c, i) => seal(key0, base0, i, Buffer.from(`Count-${i}`), PT).toString("hex") === c)))
console.log("rfc 9180 A.1.1 recipient side :", ok(decap(enc0, SK_R).equals(shared0)))
// @end

// @step roundtrip
const HEADER = Buffer.from("keats.txt")
const FILE = Buffer.from("Beauty is truth, truth beauty")
const APP = Buffer.from("hpke lesson v1") // @note The info string: it says which application this key is for.

function lock(pkR: Buffer, info: Buffer, chunks: Buffer[]): [Buffer, Buffer[]] {
  const [enc, shared] = encap(randomBytes(32), pkR) // @note A fresh throwaway key for every file. Reuse it and the next two files share a key and a nonce.
  const [key, base] = keySchedule(shared, info)
  return [enc, chunks.map((c, i) => seal(key, base, i, cat(HEADER, Buffer.from([i === chunks.length - 1 ? 1 : 0])), c))] // @note The associated data carries the last-chunk mark, so a cut-off file fails.
}

function unlock(skR: Buffer, info: Buffer, enc: Buffer, cts: Buffer[]): Buffer | null {
  if (cts.length === 0) return null // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
  try {
    const [key, base] = keySchedule(decap(enc, skR), info)
    return cat(...cts.map((c, i) => open(key, base, i, cat(HEADER, Buffer.from([i === cts.length - 1 ? 1 : 0])), c))) // @note The counter is the chunk position: dropping or swapping a chunk breaks the nonce.
  } catch {
    return null // @note One bad chunk and nothing is handed back.
  }
}

const skBob = randomBytes(32)
const pkBob = publicOf(skBob)
const chunks: Buffer[] = []
for (let i = 0; i < FILE.length; i += 10) chunks.push(FILE.subarray(i, i + 10))
const [enc, cts] = lock(pkBob, APP, chunks)
console.log("round trip, 3 chunks          :", unlock(skBob, APP, enc, cts)!.toString())
// @end

// @step attacks
const verdict = (r: Buffer | null) => (r === null ? "rejected" : "accepted")
const changed = [Buffer.from(cts[0]), ...cts.slice(1)]
changed[0][0] ^= 1
console.log("changed ciphertext            :", verdict(unlock(skBob, APP, enc, changed)))
console.log("wrong info                    :", verdict(unlock(skBob, Buffer.from("another app"), enc, cts))) // @note The same key pair and enc, but a different info string gives a different key.
console.log("wrong recipient               :", verdict(unlock(randomBytes(32), APP, enc, cts)))
console.log("last chunk dropped            :", verdict(unlock(skBob, APP, enc, cts.slice(0, 2))))
console.log("all chunks dropped            :", verdict(unlock(skBob, APP, enc, [])))
console.log("chunks reordered              :", verdict(unlock(skBob, APP, enc, [cts[1], cts[0], cts[2]])))
console.log("all-zero enc                  :", verdict(unlock(skBob, APP, Buffer.alloc(32), cts))) // @note A hostile enc of 32 zero bytes makes the Diffie-Hellman result all zeros. RFC 9180 says to abort, and the library does.
// @end
