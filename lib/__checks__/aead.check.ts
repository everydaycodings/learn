// Checks lib/aead.ts: GCM against the McGrew and Viega test cases (the GCM specification, also in NIST SP 800-38D's
// reference vectors) and against node:crypto; CTR and HMAC against node:crypto; then every claim the lesson makes
// about the four schemes, the MAC coverage, key commitment, streams and nonce limits.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv, createHmac } from "node:crypto"
import { fromHex } from "../hmac.ts"
import {
  ENC_KEY, HEADER, IV, MAC_KEY, MESSAGE, MESSAGE_TEXT, NONCE, FULL, PREFIX,
  chunkNonce, commitCollision, flipTo, gcm, gcmOpen, gcmParts, hmacSha256, log2Collision, macInput, mteOracle, open, pack, seal,
  shiftBoundary, streamOpen, streamSeal, text, toHex, unpack, fromText, ctr, be32, be64, type Bytes, type Chunk,
} from "../aead.ts"

const B = (b: Bytes) => Buffer.from(b)

// 1. GCM: McGrew and Viega, "The Galois/Counter Mode of Operation", test cases 2 and 4 (AES-128, 96-bit IV).
{
  const zero = Array<number>(16).fill(0)
  const t2 = gcm(zero, Array<number>(16).fill(0), Array<number>(12).fill(0))
  assert.equal(toHex(t2.ct), "0388dace60b6a392f328c2b971b2fe78", "test case 2 ciphertext")
  assert.equal(toHex(t2.tag), "ab6e47d42cec13bdf53a67b21257bddf", "test case 2 tag")
  const key = fromHex("feffe9928665731c6d6a8f9467308308"), iv = fromHex("cafebabefacedbaddecaf888")
  const pt = fromHex("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39")
  const aad = fromHex("feedfacedeadbeeffeedfacedeadbeefabaddad2")
  const t4 = gcm(pt, key, iv, aad)
  assert.equal(toHex(t4.ct), "42831ec2217774244b7221b784d0d49ce3aa212f2c02a4e035c17e2329aca12e21d514b25466931c7d8f6a5aac84aa051ba30b396a0aac973d58e091", "test case 4 ciphertext")
  assert.equal(toHex(t4.tag), "5bc94fbc3221a5db94fae95ae7121a47", "test case 4 tag")
  assert.equal(toHex(gcmParts(pt, key, iv, aad).tag), toHex(t4.tag), "gcmParts tag matches")
  assert.equal(toHex(gcmParts(pt, key, iv, aad).ct), toHex(t4.ct))
  // and the platform
  const c = createCipheriv("aes-128-gcm", B(ENC_KEY), B(NONCE)); c.setAAD(B(HEADER))
  const ct = Buffer.concat([c.update(B(MESSAGE)), c.final()])
  const mine = gcm(MESSAGE, ENC_KEY, NONCE, HEADER)
  assert.equal(toHex(mine.ct), ct.toString("hex")); assert.equal(toHex(mine.tag), c.getAuthTag().toString("hex"))
  assert.ok(gcmOpen(mine.ct, mine.tag, ENC_KEY, NONCE, HEADER))
  assert.equal(gcmOpen(mine.ct, mine.tag, ENC_KEY, NONCE, fromText("v1|row=42")), null, "moved to another row: rejected")
}

// 2. CTR and HMAC agree with the platform; the lesson's numbers
const sealed = seal("etm")
{
  const iv = Buffer.concat([B(NONCE), Buffer.from([0, 0, 0, 1])])
  const c = createCipheriv("aes-128-ctr", B(ENC_KEY), iv)
  assert.equal(toHex(sealed.ct), Buffer.concat([c.update(B(MESSAGE)), c.final()]).toString("hex"), "CTR ct = node aes-128-ctr")
  const input = macInput(HEADER, NONCE, sealed.ct)
  assert.equal(toHex(sealed.tag), createHmac("sha256", B(MAC_KEY)).update(B(input)).digest("hex"), "tag = node HMAC")
  assert.equal(input.length, 9 + 12 + 16 + 16, "mac input length")
  assert.equal(MESSAGE.length, 16)
}

// 3. encryption alone: change the amount to a chosen value
{
  const none = seal("none")
  const forged = flipTo(none.ct, 4, "100", "900")
  assert.equal(text(open("none", { ...none, ct: forged }).plaintext!), "PAY 900 TO ALICE")
  assert.equal(text(open("none", { ...none, ct: flipTo(none.ct, 4, "100", "999") }).plaintext!), "PAY 999 TO ALICE")
  // only the three bytes of the amount differ; the XOR of old and new decides which ciphertext bits flip
  assert.deepEqual(none.ct.map((v, i) => v ^ forged[i]).map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [4])
  assert.equal(toHex(fromText("1").map((v, i) => v ^ fromText("9")[i])), "08")
  // every scheme with a tag rejects the same edit
  for (const s of ["eam", "mte", "etm"] as const) {
    const a = seal(s)
    assert.equal(open(s, a).ok, true, s)
    assert.equal(text(open(s, a).plaintext!), MESSAGE_TEXT, s)
    const f = { ...a, ct: s === "mte" ? a.ct.map((v, i) => (i === 4 ? v ^ 8 : v)) : flipTo(a.ct, 4, "100", "900") }
    assert.equal(open(s, f).ok, false, `${s} rejects the edit`)
  }
}

// 4. the receiver of MAC-then-encrypt and encrypt-and-MAC decrypts before it can check
{
  assert.equal(open("etm", { ...sealed, ct: sealed.ct.map((v, i) => (i === 0 ? v ^ 1 : v)) }).plaintext, null, "EtM releases nothing")
  assert.equal(open("etm", sealed).decryptedFirst, false)
  assert.equal(open("eam", seal("eam")).decryptedFirst, true)
  assert.equal(open("mte", seal("mte")).decryptedFirst, true)
  // padding oracle: the two error messages differ, and 256 guesses recover the last byte of the first block
  const m = seal("mte")
  assert.equal(m.ct.length, 64, "16 + 32 bytes of tag, then a whole block of padding")
  const o = mteOracle(m)
  assert.equal(o.recovered, MESSAGE_TEXT.charCodeAt(15), "recovers E")
  assert.equal(o.badPadding, 255); assert.equal(o.other, 1)
  assert.equal(open("mte", { ...m, ct: m.ct.slice(0, 16), iv: m.iv.map((v, i) => (i === 15 ? v ^ 5 : v)) }).reason, "bad padding")
  // encrypt-and-MAC: the same message gives the same tag under a different nonce
  const n2 = NONCE.map((v, i) => (i === 11 ? v ^ 1 : v))
  const a = seal("eam"), b = { ...a, iv: n2, ct: ctr(MESSAGE, ENC_KEY, n2) }
  assert.notEqual(toHex(a.ct), toHex(b.ct)); assert.equal(toHex(a.tag), toHex(b.tag), "equal tags betray equal messages")
  assert.equal(open("eam", b).ok, true)
  const other = seal("eam", fromText("PAY 900 TO ALICE"))
  assert.notEqual(toHex(a.tag), toHex(other.tag))
}

// 5. what the MAC must cover
{
  const edit = (s: typeof sealed, h: string) => ({ ...s, header: fromText(h) })
  assert.equal(open("etm", edit(sealed, "v1|row=42")).ok, false, "header covered")
  const noHeader = { ...FULL, header: false }, noNonce = { ...FULL, nonce: false }, noLen = { ...FULL, lengths: false }
  const sh = seal("etm", MESSAGE, HEADER, noHeader)
  assert.equal(open("etm", edit(sh, "v1|row=42"), noHeader).ok, true, "header not covered: edit accepted")
  const sn = seal("etm", MESSAGE, HEADER, noNonce)
  const n2 = { ...sn, iv: NONCE.map((v, i) => (i === 0 ? v ^ 1 : v)) }
  const r = open("etm", n2, noNonce)
  assert.equal(r.ok, true); assert.notEqual(text(r.plaintext!), MESSAGE_TEXT, "nonce not covered: garbage accepted")
  assert.equal(open("etm", n2).ok, false)
  // boundary shift
  const sl = seal("etm", MESSAGE, HEADER, noLen)
  const w = shiftBoundary(pack(sl))
  const u = unpack(w)
  assert.equal(text(u.header), "v1|row=1"); assert.equal(u.iv.length, 12)
  assert.equal(open("etm", u, noLen).ok, true, "no lengths: the boundary moves and the tag still fits")
  assert.notEqual(text(open("etm", u, noLen).plaintext!), MESSAGE_TEXT)
  assert.equal(open("etm", unpack(shiftBoundary(pack(sealed)))).ok, false, "lengths covered: rejected")
  assert.deepEqual(unpack(pack(sealed)), sealed)
}

// 6. GHASH pieces: tag = AES(counter 1) xor the polynomial; and length block of the example
{
  const p = gcmParts(MESSAGE, ENC_KEY, NONCE, HEADER)
  assert.equal(toHex(p.tag), toHex(gcm(MESSAGE, ENC_KEY, NONCE, HEADER).tag))
  assert.equal(p.inputs.length, 3, "one aad block, one ciphertext block, the length block")
  assert.equal(toHex(p.inputs[2]), "0000000000000048" + "0000000000000080", "72 bits of aad, 128 bits of ciphertext")
  assert.equal(toHex(be64(2 ** 33 + 5)), "0000000200000005")
}

// 7. key commitment: one ciphertext and tag, opened by two keys
{
  const kA = ENC_KEY, kB = fromHex("a0a1a2a3a4a5a6a7a8a9aaabacadaeaf")
  const mA = fromText("PAY 100 TO ALICE"), mB = fromText("PAY 900 TO MALLO")
  const { ct, tag } = commitCollision(kA, kB, NONCE, mA, mB)
  assert.equal(ct.length, 48)
  const a = gcmOpen(ct, tag, kA, NONCE), b = gcmOpen(ct, tag, kB, NONCE)
  assert.ok(a && b, "both keys open it")
  assert.equal(text(a.slice(0, 16)), "PAY 100 TO ALICE"); assert.equal(text(b.slice(16, 32)), "PAY 900 TO MALLO")
  for (const [k, want] of [[kA, a], [kB, b]] as const) {
    const d = createDecipheriv("aes-128-gcm", B(k), B(NONCE)); d.setAuthTag(B(tag))
    assert.equal(Buffer.concat([d.update(B(ct)), d.final()]).toString("hex"), toHex(want), "node agrees")
  }
}

// 8. streams
{
  const chunks = [fromText("chunk zero.."), fromText("chunk one..."), fromText("chunk two..."), fromText("end.")]
  for (const kind of ["naive", "stream"] as const) {
    const s = streamSeal(kind, chunks)
    const all = streamOpen(kind, s)
    assert.equal(all.error, null); assert.equal(all.released.length, 4)
    const cut = streamOpen(kind, s.slice(0, 3))
    const swapped: Chunk[] = [s[0], s[2], s[1], s[3]]
    const re = streamOpen(kind, swapped)
    if (kind === "naive") {
      assert.equal(cut.error, null, "naive: truncation accepted"); assert.equal(cut.released.length, 3)
      assert.equal(re.error, null, "naive: reordering accepted"); assert.equal(text(re.released[1]), "chunk two...")
    } else {
      assert.equal(cut.error, "chunk 2 rejected", "truncation: the new last chunk was not sealed as last")
      assert.equal(re.error, "chunk 1 rejected")
    }
  }
  assert.equal(toHex(chunkNonce(PREFIX, 2, true)), "53545245414d31" + "00000002" + "01")
  assert.equal(toHex(be32(258)), "00000102")
}

// 9. nonce limits: SP 800-38D section 8.3, 2^32 random 96-bit nonces per key; the chance is 2^-33 by the birthday bound
{
  assert.equal(log2Collision(32, 96), -33)
  assert.equal(log2Collision(48, 96), -1, "at 2^48 messages a repeat is about as likely as not (2^-1)")
  assert.equal(log2Collision(64, 192), -65, "XChaCha20: 192-bit nonces")
  assert.equal(log2Collision(0, 96) < -90, true)
}
void IV
void hmacSha256
console.log("aead.check.ts: ok")
