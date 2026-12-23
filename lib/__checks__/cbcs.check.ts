// Run: node lib/__checks__/cbcs.check.ts
// Where the reference values come from:
//  - AES-CBC: NIST SP 800-38A, F.2.1 (CBC-AES128.Encrypt) and F.2.2 (Decrypt), and Node's own aes-128-cbc as a second implementation.
//  - The pattern: Chromium media/cdm/cbcs_decryptor.cc (its example: pattern 2:3 over 11 blocks gives E E U U U E E U U U E, and a partial block at
//    the end stays clear; it quotes ISO/IEC 23001-7:2016 sections 9.6.1 and 10.4.2). Apple's HLS Sample Encryption note: 16 encrypted bytes then
//    144 clear.
//  - The chain: ffmpeg 6.1.1 libavformat/mov.c cbcs_scheme_decrypt (IV reset from the sample's IV for every subsample, one CBC state carried over the
//    runs inside a subsample), and FIXTURE below: a real file whose samples are encrypted by lib/cbcs.ts, which ffmpeg 6.1.1 decrypts to exactly the
//    clear packets of the clear file (checked when ffmpeg is installed). ISO/IEC 23001-7 itself is paywalled and was not opened.
//  - tenc version 1: the field order ffmpeg's mov_read_tenc reads: version/flags, reserved, pattern byte, is_protected, per-sample IV size, key ID,
//    then (protected and IV size 0) the constant IV size and the constant IV.
// FIXTURE lib/__checks__/fixtures/cbcs-ffmpeg.mp4: ffmpeg 6.1.1 `-f lavfi -i testsrc2=size=96x64:rate=8:duration=1 -c:v libx264 -g 4 -bf 0 -crf 28`, then
//    `-c copy -encryption_scheme cenc-aes-ctr -encryption_key <KEY> -encryption_kid <KID>`; its samples were decrypted with lib/cencbox.ts and encrypted again
//    as cbcs 1:9 with the constant IV, and schm, tenc, senc, saiz and saio were rewritten (ffmpeg's own writer only makes 'cenc'). SHA-256 of each clear sample below.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv, createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { cbc, cbcDecrypt } from "../modes.ts"
import { walkBoxes, readSenc, parseSaiz, parseSaio } from "../cencbox.ts"
import {
  CLEAR, CONST_IV, ENCRYPTED, ENTRIES, FRAGMENT, KEY, KID, LONG, SINF, SIZES, TENC1, VIDEO_PATTERN, blockMap, buildTenc1, cbcsRuns, cbcsSample, checkCbcs,
  decryptFragment, fromHex, parseTenc1, patternByte, patternOf, text, toHex, type Bytes, type Pattern, type Subsample,
} from "../cbcs.ts"

const nodeCbc = (dir: "enc" | "dec", key: Bytes, iv: Bytes, data: Bytes): Bytes => {
  const c = (dir === "enc" ? createCipheriv : createDecipheriv)("aes-128-cbc", Buffer.from(key), Buffer.from(iv))
  c.setAutoPadding(false)
  return Array.from(Buffer.concat([c.update(Buffer.from(data)), c.final()]))
}
const throws = (f: () => unknown, re: RegExp) => assert.throws(f, (e: Error) => re.test(e.message), `expected an error matching ${re}`)

// --- AES-CBC against NIST SP 800-38A F.2 ----------------------------------------------------------------------------
{
  const key = fromHex("2b7e151628aed2a6abf7158809cf4f3c"), iv = fromHex("000102030405060708090a0b0c0d0e0f")
  const pt = fromHex("6bc1bee22e409f96e93d7e117393172a" + "ae2d8a571e03ac9c9eb76fac45af8e51" + "30c81c46a35ce411e5fbc1191a0a52ef" + "f69f2445df4f9b17ad2b417be66c3710")
  const ct = fromHex("7649abac8119b246cee98e9b12e9197d" + "5086cb9b507219ee95db113a917678b2" + "73bed6b8e3c1743b7116e69e22229516" + "3ff1caa1681fac09120eca307586e1a7")
  assert.deepEqual(cbc(pt, key, iv), ct) // F.2.1
  assert.deepEqual(cbcDecrypt(ct, key, iv), pt) // F.2.2
  assert.deepEqual(nodeCbc("enc", key, iv, pt), ct)
  // The whole sample with no pattern at all (crypt 0, skip 0, no subsamples) is plain CBC over every whole block.
  assert.deepEqual(cbcsSample(pt, key, iv, null, { crypt: 0, skip: 0 }, "encrypt"), ct)
}

// --- the pattern ---------------------------------------------------------------------------------------------------------
{
  // Chromium's example: pattern 2:3 over 11 blocks.
  assert.deepEqual(blockMap(176, { crypt: 2, skip: 3 }), [true, true, false, false, false, true, true, false, false, false, true])
  assert.deepEqual(cbcsRuns(176, { crypt: 2, skip: 3 }), [[0, 32], [80, 112], [160, 176]]) // the last run is one block: a short last run is still encrypted
  assert.deepEqual(cbcsRuns(407, VIDEO_PATTERN), [[0, 16], [160, 176], [320, 336]]) // 25 whole blocks and 7 bytes: blocks 0, 10, 20
  assert.deepEqual(cbcsRuns(21, VIDEO_PATTERN), [[0, 16]]) // the running example: 16 encrypted, 5 left clear
  assert.deepEqual(cbcsRuns(19, VIDEO_PATTERN), [[0, 16]])
  assert.deepEqual(cbcsRuns(15, VIDEO_PATTERN), []) // less than one block: nothing to encrypt
  assert.deepEqual(cbcsRuns(16, VIDEO_PATTERN), [[0, 16]])
  assert.deepEqual(cbcsRuns(0, VIDEO_PATTERN), [])
  assert.deepEqual(cbcsRuns(165, { crypt: 0, skip: 0 }), [[0, 160]]) // 0:0 means every whole block
  assert.deepEqual(cbcsRuns(160, { crypt: 10, skip: 0 }), [[0, 160]])
  assert.deepEqual(cbcsRuns(1000, { crypt: 1, skip: 0 }), [[0, 992]])
  assert.equal(patternByte(VIDEO_PATTERN), 0x19)
  assert.deepEqual(patternOf(0x19), VIDEO_PATTERN)
  assert.deepEqual(patternOf(0x91), { crypt: 9, skip: 1 }) // the swapped reading is a different pattern
  throws(() => cbcsRuns(100, { crypt: 0, skip: 9 }), /encrypt nothing/)
  throws(() => cbcsRuns(100, { crypt: 16, skip: 0 }), /4 bits/)
  throws(() => cbcsRuns(-1, VIDEO_PATTERN), /not a size/)
  // How much of the long NAL unit is encrypted: exact numbers used in the lesson.
  assert.equal(LONG.bytes.length, 412)
  const enc = cbcsSample(LONG.bytes, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "encrypt")
  const changed = enc.filter((b, i) => b !== LONG.bytes[i]).length
  assert.ok(changed <= 48 && changed >= 44, `${changed} bytes changed`) // 3 blocks of 16; a few bytes can match by chance
  assert.deepEqual(enc.slice(0, 5), LONG.bytes.slice(0, 5)) // the length and header stay readable
  assert.deepEqual(enc.slice(405), LONG.bytes.slice(405)) // so do the 7 trailing bytes
}

// --- the chain ------------------------------------------------------------------------------------------------------------
{
  const p = CLEAR[0].bytes
  const subs = ENTRIES[0].subsamples!
  const e = ENCRYPTED[0]
  // Sample 0 is 50 bytes: 5 clear, 21 protected (16 encrypted, 5 clear), 5 clear, 19 protected (16 encrypted, 3 clear).
  assert.deepEqual(e.slice(0, 5), p.slice(0, 5)); assert.deepEqual(e.slice(21, 26), p.slice(21, 26)); assert.deepEqual(e.slice(26, 31), p.slice(26, 31)); assert.deepEqual(e.slice(47), p.slice(47))
  const key = fromHex(KEY)
  // Each subsample is a fresh CBC run from the constant IV: block = AES-CBC(key, IV, plaintext block), computed by Node on its own.
  assert.deepEqual(e.slice(5, 21), nodeCbc("enc", key, CONST_IV, p.slice(5, 21)))
  assert.deepEqual(e.slice(31, 47), nodeCbc("enc", key, CONST_IV, p.slice(31, 47)))
  assert.deepEqual(cbcsSample(e, KEY, CONST_IV, subs, VIDEO_PATTERN, "decrypt"), p)
  assert.equal(text(cbcsSample(e, KEY, CONST_IV, subs, VIDEO_PATTERN, "decrypt").slice(5, 26)), "the lamp turns slowly")
  // The wrong ways give wrong bytes. "never-restart" only differs from the right one from the second subsample on.
  const never = cbcsSample(e, KEY, CONST_IV, subs, VIDEO_PATTERN, "decrypt", "never-restart")
  assert.deepEqual(never.slice(0, 26), p.slice(0, 26))
  assert.notDeepEqual(never.slice(31, 47), p.slice(31, 47))
  // Chain over runs: in the long NAL unit the second encrypted block is chained to the FIRST ENCRYPTED block's ciphertext (not to the clear block before it).
  const le = cbcsSample(LONG.bytes, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "encrypt")
  const blk = (a: Bytes, n: number) => a.slice(5 + 16 * n, 5 + 16 * n + 16)
  assert.deepEqual(blk(le, 10), nodeCbc("enc", key, blk(le, 0), blk(LONG.bytes, 10)))
  assert.notDeepEqual(blk(le, 10), nodeCbc("enc", key, CONST_IV, blk(LONG.bytes, 10))) // restarting for each run would give this instead
  assert.deepEqual(cbcsSample(le, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "decrypt"), LONG.bytes)
  const perRun = cbcsSample(le, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "decrypt", "per-run")
  assert.deepEqual(perRun.slice(0, 21), LONG.bytes.slice(0, 21)); assert.notDeepEqual(perRun.slice(165, 181), LONG.bytes.slice(165, 181))
  // With a pattern of 2:3 the chain runs on across the two blocks of a run AND from run to run.
  const p23: Pattern = { crypt: 2, skip: 3 }
  const body = LONG.bytes.slice(5, 5 + 176)
  const e23 = cbcsSample(body, KEY, CONST_IV, null, p23, "encrypt")
  const first = nodeCbc("enc", key, CONST_IV, body.slice(0, 32))
  assert.deepEqual(e23.slice(0, 32), first)
  assert.deepEqual(e23.slice(80, 112), nodeCbc("enc", key, first.slice(16), body.slice(80, 112)))
  assert.deepEqual(e23.slice(32, 80), body.slice(32, 80))
  assert.deepEqual(cbcsSample(e23, KEY, CONST_IV, null, p23, "decrypt"), body)
  // No integrity: flip one bit of the ciphertext of block 0. Block 0 comes out scrambled, and block 10 (chained to it) gets exactly that one bit flipped.
  const tampered = le.slice(); tampered[5] ^= 0x01
  const td = cbcsSample(tampered, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "decrypt")
  const bits = (a: Bytes, b: Bytes) => a.reduce((n, x, i) => n + [...(x ^ b[i]).toString(2)].filter((c) => c === "1").length, 0)
  assert.equal(bits(blk(td, 10), blk(LONG.bytes, 10)), 1)
  assert.equal(bits(blk(td, 0), blk(LONG.bytes, 0)), 59) // block 0 is scrambled: 59 of 128 bits differ
  assert.deepEqual(blk(td, 20), blk(LONG.bytes, 20)) // later blocks are untouched
  // Equal first blocks in different subsamples give equal ciphertext (the chain restarts at the same IV): the leak the lesson states.
  const twice = [...LONG.bytes.slice(0, 21), ...LONG.bytes.slice(0, 21)]
  const t = cbcsSample(twice, KEY, CONST_IV, [{ clear: 5, prot: 16 }, { clear: 5, prot: 16 }], VIDEO_PATTERN, "encrypt")
  assert.deepEqual(t.slice(5, 21), t.slice(26, 42))
}

// --- tenc version 1 ------------------------------------------------------------------------------------------------------
{
  const b = buildTenc1(TENC1)
  assert.equal(b.length, 49)
  assert.deepEqual(b.slice(0, 8), [0, 0, 0, 49, 116, 101, 110, 99]) // size 49, "tenc"
  assert.equal(toHex(b.slice(8)), "01000000" + "00" + "19" + "01" + "00" + KID + "10" + toHex(CONST_IV))
  assert.deepEqual(parseTenc1(b.slice(8)), TENC1)
  assert.equal(SINF.length, 8 + 12 + 20 + 8 + 49) // frma 12, schm 20, schi header 8, tenc 49
  // The version 0 box of the earlier lesson parses with no pattern and per-sample IVs.
  const v0 = [0, 0, 0, 0, 0, 0, 1, 8, ...fromHex(KID)]
  assert.deepEqual(parseTenc1(v0), { crypt: 0, skip: 0, isProtected: 1, ivSize: 8, kid: KID, constantIv: null })
  const body = b.slice(8)
  throws(() => parseTenc1(body.slice(0, 20)), /needs at least 24/)
  throws(() => parseTenc1([2, ...body.slice(1)]), /version 2/)
  throws(() => parseTenc1(body.slice(0, 24)), /no constant IV size/)
  throws(() => parseTenc1(body.slice(0, 30)), /constant IV size is 16 but 5 IV bytes/)
  throws(() => parseTenc1([...body.slice(0, 24), 12, ...CONST_IV.slice(0, 12)]), /not 8 or 16/)
  throws(() => parseTenc1([...body.slice(0, 24), 8, ...CONST_IV]), /constant IV size is 8 but 16 IV bytes/)
  throws(() => parseTenc1([...body.slice(0, 7), 12, ...body.slice(8)]), /not 0, 8 or 16/)
  throws(() => parseTenc1([...v0.slice(0, 5), 0x19, ...v0.slice(6)]), /patterns need version 1/)
  throws(() => parseTenc1([...body, 0]), /constant IV size is 16 but 17/)
  throws(() => parseTenc1([...v0, 0]), /unexpected bytes/)
}

// --- malformed input -------------------------------------------------------------------------------------------------------
{
  const s = CLEAR[0].bytes, subs = ENTRIES[0].subsamples!
  assert.equal(checkCbcs(s.length, subs, VIDEO_PATTERN, CONST_IV), null)
  assert.match(checkCbcs(s.length, subs, { crypt: 0, skip: 0 }, CONST_IV)!, /pattern 0:0 with subsamples/)
  assert.equal(checkCbcs(s.length, null, { crypt: 0, skip: 0 }, CONST_IV), null) // audio: no subsamples, 0:0 is fine
  assert.match(checkCbcs(s.length, subs, VIDEO_PATTERN, CONST_IV.slice(0, 8))!, /IV is 8 bytes, CBC needs 16/)
  assert.match(checkCbcs(s.length, [{ clear: 5, prot: 21 }, { clear: 5, prot: 18 }], VIDEO_PATTERN, CONST_IV)!, /cover 49 bytes, sample is 50/)
  assert.match(checkCbcs(s.length, subs, { crypt: 0, skip: 9 }, CONST_IV)!, /encrypt nothing/)
  throws(() => cbcsSample(s, KEY, CONST_IV.slice(0, 8), subs, VIDEO_PATTERN, "decrypt"), /IV is 8 bytes/)
  // A protected size that is not a multiple of 16 is allowed: the trailing partial block stays clear.
  const odd: Subsample[] = [{ clear: 5, prot: 21 }]
  const o = cbcsSample(s.slice(0, 26), KEY, CONST_IV, odd, VIDEO_PATTERN, "encrypt")
  assert.deepEqual(o.slice(21), s.slice(21, 26))
  // An audio sample of 37 bytes with no subsamples: two whole blocks encrypted, 5 bytes clear.
  const au = Array.from({ length: 37 }, (_, i) => i * 7 + 1)
  const ae = cbcsSample(au, KEY, CONST_IV, null, { crypt: 0, skip: 0 }, "encrypt")
  assert.deepEqual(ae.slice(32), au.slice(32)); assert.notDeepEqual(ae.slice(0, 32), au.slice(0, 32))
  assert.deepEqual(cbcsSample(ae, KEY, CONST_IV, null, { crypt: 0, skip: 0 }, "decrypt"), au)
}

// --- the fragment, built and read back -------------------------------------------------------------------------------------
{
  assert.deepEqual(decryptFragment(FRAGMENT.bytes, KEY, TENC1), CLEAR.map((c) => c.bytes))
  const all = walkBoxes(FRAGMENT.bytes)
  const senc = all.find((x) => x.type === "senc")!
  // No IVs: version/flags 4 + count 4 + per sample (count 2 + 2 subsamples x 6) = 8 + 3 x 14, plus the 8-byte header.
  assert.equal(senc.size, 8 + 8 + 3 * 14)
  assert.deepEqual(parseSaiz(FRAGMENT.bytes.slice(all.find((x) => x.type === "saiz")!.start, all.find((x) => x.type === "saiz")!.end)), [14, 14, 14])
  assert.equal(parseSaio(FRAGMENT.bytes.slice(all.find((x) => x.type === "saio")!.start, all.find((x) => x.type === "saio")!.end)), senc.payload + 8 - all.find((x) => x.type === "moof")!.start)
  // ivSize 8 read from a senc with no IVs is the mistake the lesson shows: the sizes come out wrong.
  assert.throws(() => readSenc(FRAGMENT.bytes.slice(senc.start, senc.end), 8, SIZES))
}

// --- FIXTURE: a real file, made by ffmpeg and rewritten as cbcs; ffmpeg decrypts it ----------------------------------------------
{
  const f: Bytes = Array.from(readFileSync(new URL("./fixtures/cbcs-ffmpeg.mp4", import.meta.url)))
  const SHA = ["bedfbe5ef3261c74ddd054a759f61ba52947c58a8cbb01c5fd2d565a3a0b01ab", "0a696afb8d3c2917bac6b67c72ebc74fdbd85e3475fb545d67b3f6e89a4f929e", "683717d1d4bd68dbc646042baab1fe9927b590e1a874e090b95c386600989c43", "9856c7d0f5a04b9c7dedebef722d47acafa0b2d1f656fb2c00c1b3be05948bf1", "e6b7531d135771ece9056e45855afb69d3520d1b0aff6d6cb5fe02b775edcb4c", "e04fee5c41797b754e6620f899b68f6972ae6a924a23f4b07b4c0f6c6fd30917", "3d7a8e233cf14a54b817a845ca5c74e3ad3a8fb9d107cfd6a9996028cc4c7e56", "849606cc962172f43eb7e278f1de6b031205104a299994cb62fe5a40747fdc50"]
  const rd = (o: number) => ((f[o] << 24) | (f[o + 1] << 16) | (f[o + 2] << 8) | f[o + 3]) >>> 0
  const all = walkBoxes(f)
  const stsz = all.find((x) => x.type === "stsz")!, stco = all.find((x) => x.type === "stco")!, senc = all.find((x) => x.type === "senc")!
  const n = rd(stsz.payload + 8), sizes = Array.from({ length: n }, (_, i) => rd(stsz.payload + 12 + 4 * i))
  const tencAt = Buffer.from(f).indexOf("tenc") - 4
  const tenc = parseTenc1(f.slice(tencAt + 8, tencAt + rd(tencAt)))
  assert.deepEqual(tenc, { crypt: 1, skip: 9, isProtected: 1, ivSize: 0, kid: KID, constantIv: CONST_IV })
  assert.equal(Buffer.from(f).toString("latin1", Buffer.from(f).indexOf("schm") + 8, Buffer.from(f).indexOf("schm") + 12), "cbcs")
  const entries = readSenc(f.slice(senc.start, senc.end), 0, sizes)
  let o = rd(stco.payload + 8)
  const clearSamples = sizes.map((s, i) => {
    const part = f.slice(o, o + s); o += s
    return cbcsSample(part, KEY, tenc.constantIv!, entries[i].subsamples, tenc, "decrypt")
  })
  clearSamples.forEach((c, i) => assert.equal(createHash("sha256").update(Buffer.from(c)).digest("hex"), SHA[i], `sample ${i}`))
  assert.equal(n, 8)
  // The first sample has two NAL units with 620 and 1184 protected bytes: 38 whole blocks (4 encrypted) and 74 (8 encrypted).
  assert.deepEqual(entries[0].subsamples, [{ clear: 5, prot: 620 }, { clear: 5, prot: 1184 }])
  assert.equal(cbcsRuns(620, VIDEO_PATTERN).length, 4); assert.equal(cbcsRuns(1184, VIDEO_PATTERN).length, 8)
  assert.equal(entries.reduce((a, e) => a + e.subsamples!.reduce((b, x) => b + cbcsRuns(x.prot, VIDEO_PATTERN).reduce((c, [x0, x1]) => c + x1 - x0, 0), 0), 0), 592) // encrypted bytes of 5337
  assert.equal(sizes.reduce((a, b) => a + b, 0), 5337)
  assert.equal(parseSaiz(f.slice(all.find((x) => x.type === "saiz")!.start, all.find((x) => x.type === "saiz")!.end))[0], 14)

  const probe = spawnSync("ffmpeg", ["-version"])
  if (probe.status !== 0) console.log("skip ffmpeg cross-check (ffmpeg not installed)")
  else {
    const dir = mkdtempSync(path.join(tmpdir(), "cbcs-"))
    const file = path.join(dir, "cbcs.mp4")
    writeFileSync(file, Buffer.from(f))
    const r = spawnSync("ffmpeg", ["-v", "error", "-decryption_key", KEY, "-i", file, "-c", "copy", "-f", "framemd5", "-"], { maxBuffer: 1 << 24 })
    assert.equal(r.status, 0)
    const md5s = r.stdout.toString().split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(",").pop()!.trim())
    assert.deepEqual(md5s, clearSamples.map((c) => createHash("md5").update(Buffer.from(c)).digest("hex"))) // ffmpeg's decrypted packets are our clear samples
    const nokey = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-c", "copy", "-f", "framemd5", "-"], { maxBuffer: 1 << 24 })
    assert.notDeepEqual(nokey.stdout.toString().split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(",").pop()!.trim()), md5s) // without the key the packets are the ciphertext
    console.log("ffmpeg 6.1 decrypts the cbcs fixture to the clear samples")
  }
}
console.log("cbcs checks passed")
