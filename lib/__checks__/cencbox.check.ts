// Run: node lib/__checks__/cencbox.check.ts
// Where the reference values come from:
//  - AES-CTR: NIST SP 800-38A, F.5.1 (CTR-AES128.Encrypt), and Node's own aes-128-ctr as an independent implementation.
//  - Box layouts and sample bytes: a real file made by ffmpeg 6.1.1 on this machine (FIXTURE below), checked against what ffmpeg
//    itself decrypts (-decryption_key) when ffmpeg is installed. Layout details (tenc fields, senc flag 2 for subsamples, IV then
//    subsample count then 6-byte entries, saio pointing at the first IV, the counter running on across a sample's NAL units) are
//    what ffmpeg's source does: libavformat/movenccenc.c, libavformat/mov.c, libavutil/aes_ctr.c (tag n6.1.1).
//  - pssh: the W3C "cenc" Initialization Data Format note (https://www.w3.org/TR/eme-initdata-cenc/): version 1 layout, data size 0,
//    the example of 68 bytes (which has two key IDs), and the common system ID. Other system IDs: DASH-IF content protection identifiers.
//  ffmpeg 6.1 writes senc only for non-fragmented files, so the fixture is a plain encrypted MP4. The senc box has the same layout
//    inside a fragment's traf, which the lesson builds itself (lib/cencbox.ts, buildFragment) and checks by round trip.
import assert from "node:assert/strict"
import { createDecipheriv } from "node:crypto"
import { spawnSync } from "node:child_process"
import { writeFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  COMMON_SYSTEM_ID, CLEAR, ENCRYPTED, ENTRIES, FAULTS, FRAGMENT, IV0, KEY, KID, PSSH_COMMON, SENC, SINF, SIZES, SYSTEMS, TENC, buildPssh, buildSaio, buildSaiz, buildSenc, buildSinf,
  cencSample, cencSampleRestart, counterBlock, decryptFragment, fromHex, keystream, keystreamStart, parsePssh, parseSaio, parseSaiz, parseSinf, parseTenc, protectedRanges,
  readSenc, text, toHex, tryRead, walkBoxes, ivFor, type Bytes,
} from "../cencbox.ts"

const b64 = (s: string) => Array.from(Buffer.from(s, "base64"))
const nodeCtr = (key: Bytes, counter: Bytes, data: Bytes): Bytes => {
  const d = createDecipheriv("aes-128-ctr", Buffer.from(key), Buffer.from(counter))
  return Array.from(Buffer.concat([d.update(Buffer.from(data)), d.final()]))
}

// FIXTURE: ffmpeg 6.1.1, `-f lavfi -i testsrc=size=48x32:rate=8:duration=1 -c:v libx264 -g 4 -bf 0` (clear.mp4), then
// `-c copy -encryption_scheme cenc-aes-ctr -encryption_key 8a2f2a112c8b2bb32350df1dc6e93ae1 -encryption_kid 7c745cac571cf7d74128e25c83c9a84e` (enc.mp4). 8 frames, a few KB.
const CLEAR_MP4 = b64(
"AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAAB9RtZGF0AAACawYF//9n3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCBy"
  + "MzEwOCAzMWUxOWY5IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQu"
  + "aHRtbCAtIG9wdGlvbnM6IGNhYmFjPTEgcmVmPTEgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MzoweDExMyBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9"
  + "MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0"
  + "X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0x"
  + "IGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTAgd2VpZ2h0cD0xIGtleWludD00IGtleWludF9taW49"
  + "MSBzY2VuZWN1dD0wIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFw"
  + "bWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAH0ZYiEN+iZrH0IE7v/BZdiftsUXyxDT8HPFHdA5/IndcLDzjgygwEZEtG+T/Lm"
  + "c/wYDPiyL6rQMXwo8YDl017bxI0KEeUP5Rz8sFOuePiycaXrM55gUjQjDVuXhqu7MWfOpAzpUR59R7knbi8T/9AQd9CISGx373G1EgZqUu3fYSyvA8anG8wT"
  + "hzFNHnbig9db0+dop6Z8V5c6u6vkCIu82dk/8vYB/Z5KF9xTZve7m7tMJUT3EVySAMpFS1USa/72RYdDszy0LGBuCKiic3baFYkHgO/1td2fYZON3gmLxvA5"
  + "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"
  + "LjE2LjEwMA==",
)
const ENC_MP4 = b64(
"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"
  + "TgAAABRidHJ0AAAAAAAAPmAAAD5gAAAAGHN0dHMAAAAAAAAAAQAAAAgAAAgAAAAAGHN0c3MAAAAAAAAAAgAAAAEAAAAFAAAAHHN0c2MAAAAAAAAAAQAAAAEA"
  + "AAAIAAAAAQAAADRzdHN6AAAAAAAAAAAAAAAIAAAEZwAAADAAAABEAAAARwAAAhQAAAArAAAAOwAAADAAAAAUc3RjbwAAAAAAAAABAAAAMAAAAJZzZW5jAAAA"
  + "AgAAAAh1oUtBLexZdQACAAUAAAJqAAUAAAHzdaFLQS3sWXYAAQAFAAAAK3WhS0Et7Fl3AAEABQAAAD91oUtBLexZeAABAAUAAABCdaFLQS3sWXkAAQAFAAAC"
  + "D3WhS0Et7Fl6AAEABQAAACZ1oUtBLexZewABAAUAAAA2daFLQS3sWXwAAQAFAAAAKwAAABRzYWlvAAAAAAAAAAEAAAtFAAAAGXNhaXoAAAAAAAAAAAgWEBAQ"
  + "EBAQEAAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABM"
  + "YXZmNjAuMTYuMTAw",
)

const be32 = (b: Bytes, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0

// --- 1. AES-CTR against NIST SP 800-38A F.5.1 ---------------------------------------------------------------------------------
const NIST_KEY = "2b7e151628aed2a6abf7158809cf4f3c"
const NIST_CTR = "f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff"
const NIST_PT = "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710"
const NIST_CT = "874d6191b620e3261bef6864990db6ce9806f66b7970fdff8617187bb9fffdff5ae4df3edbd5d35e5b4f09020db03eab1e031dda2fbe03d1792170a0f3009cee"
assert.equal(toHex(cencSample(fromHex(NIST_PT), NIST_KEY, { iv: fromHex(NIST_CTR), subsamples: null })), NIST_CT)
assert.equal(toHex(nodeCtr(fromHex(NIST_KEY), fromHex(NIST_CTR), fromHex(NIST_PT))), NIST_CT) // Node agrees with the published vector
// a 16-byte IV counts in all 128 bits: this one carries across the whole block
const wrapIv = fromHex("00000000000000000000000000ffffff")
assert.equal(toHex(counterBlock(wrapIv, 1)), "00000000000000000000000001000000")
assert.equal(toHex(counterBlock(fromHex("ffffffffffffffffffffffffffffffff"), 1)), "00000000000000000000000000000000")
assert.equal(toHex(counterBlock(fromHex("9f3b7a1c52d0e468"), 0x1_0000_0000)), "9f3b7a1c52d0e468" + "0000000100000000") // 8-byte IV: the counter is the low 8 bytes
assert.equal(toHex(counterBlock(fromHex("ffffffffffffffff"), 1)), "ffffffffffffffff0000000000000001") // and never carries into the IV
assert.equal(toHex(counterBlock(fromHex("9f3b7a1c52d0e468"), 255)), "9f3b7a1c52d0e468" + "00000000000000ff")
// the keystream, from any starting byte
const iv8 = fromHex(IV0)
const ks = keystream(KEY, iv8, 0, 100)
assert.equal(toHex(nodeCtr(fromHex(KEY), [...iv8, ...Array(8).fill(0)], Array(100).fill(0))), toHex(ks))
assert.equal(toHex(keystream(KEY, iv8, 21, 30)), toHex(ks.slice(21, 51)))
for (const n of [0, 1, 15, 16, 17, 31, 32, 33, 200]) {
  const data = Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255)
  assert.equal(toHex(cencSample(data, KEY, { iv: iv8, subsamples: null })), toHex(nodeCtr(fromHex(KEY), [...iv8, ...Array(8).fill(0)], data)))
}

// --- 2. subsamples: the counter runs on across a sample's protected ranges ---------------------------------------------------
for (let i = 0; i < 3; i++) {
  const clear = CLEAR[i].bytes, e = ENTRIES[i]
  const ranges = protectedRanges(clear.length, e.subsamples)
  const joined = ranges.flatMap(([s, t]) => clear.slice(s, t))
  const reference = nodeCtr(fromHex(KEY), [...e.iv, ...Array(8).fill(0)], joined) // one Node stream over the protected bytes, in order
  let used = 0
  const expect = clear.slice()
  for (const [s, t] of ranges) for (let k = s; k < t; k++) expect[k] = reference[used++]
  assert.equal(toHex(ENCRYPTED[i]), toHex(expect))
  assert.equal(toHex(cencSample(ENCRYPTED[i], KEY, e)), toHex(clear)) // decrypting reproduces the clear sample
  const prot = protectedRanges(clear.length, e.subsamples)
  let at = 0
  for (const [s, t] of prot) { assert.deepEqual(ENCRYPTED[i].slice(at, s), clear.slice(at, s)); assert.notDeepEqual(ENCRYPTED[i].slice(s, t), clear.slice(s, t)); at = t } // length + NAL header stay clear
}
assert.deepEqual(SIZES, [50, 52, 52])
assert.deepEqual(CLEAR[0].subsamples, [{ clear: 5, prot: 21 }, { clear: 5, prot: 19 }])
assert.deepEqual(keystreamStart(CLEAR[0].subsamples, 0), [0, 0])
assert.deepEqual(keystreamStart(CLEAR[0].subsamples, 1), [1, 5]) // 21 protected bytes before it: one whole block and 5 bytes
const wrong = cencSampleRestart(ENCRYPTED[0], KEY, ENTRIES[0])
assert.equal(toHex(wrong.slice(0, 26)), toHex(CLEAR[0].bytes.slice(0, 26))) // the first range is right...
assert.notEqual(toHex(wrong.slice(31)), toHex(CLEAR[0].bytes.slice(31))) // ...the second is garbage
// Each sample uses its own IV: reusing one IV for two samples lets anyone XOR the two ciphertexts and cancel the keystream.
const sameIv = [cencSample(CLEAR[0].bytes, KEY, { iv: iv8, subsamples: CLEAR[0].subsamples }), cencSample(CLEAR[1].bytes, KEY, { iv: iv8, subsamples: CLEAR[1].subsamples })]
assert.equal(text([sameIv[0][5] ^ sameIv[1][5] ^ CLEAR[1].bytes[5]]), text([CLEAR[0].bytes[5]])) // c0 xor c1 = p0 xor p1 where both are protected
assert.equal(sameIv[0][5] ^ sameIv[1][5], 0x1f) // the lesson quotes this value
assert.equal(CLEAR[0].bytes[5] ^ CLEAR[1].bytes[5], 0x1f)
assert.equal(toHex(ivFor(0)), IV0)
assert.equal(toHex(ivFor(1)), "9f3b7a1c52d0e469")

// --- 3. the lesson's own boxes -------------------------------------------------------------------------------------------------------
assert.equal(PSSH_COMMON.length, 52)
const two = buildPssh({ version: 1, systemId: COMMON_SYSTEM_ID, kids: [KID, "00112233445566778899aabbccddeeff"], data: [] })
assert.equal(two.length, 68) // the W3C note's example is 68 bytes: size, type, version and flags, system ID, count, two key IDs, data size 0
assert.deepEqual(parsePssh(PSSH_COMMON), { version: 1, systemId: COMMON_SYSTEM_ID, kids: [KID], data: [] })
assert.equal(SYSTEMS[0].systemId, COMMON_SYSTEM_ID)
const v0 = buildPssh({ version: 0, systemId: SYSTEMS[1].systemId, kids: [], data: [1, 2, 3] })
assert.deepEqual(parsePssh(v0).data, [1, 2, 3])
assert.throws(() => parsePssh([...PSSH_COMMON.slice(0, 8), 2, ...PSSH_COMMON.slice(9)]), /version 2/)
assert.throws(() => parsePssh(PSSH_COMMON.slice(0, 40)), /says 52 bytes/)
assert.throws(() => parsePssh([...PSSH_COMMON.slice(0, 48), 0, 0, 0, 9]), /data size is 9/)
const sinf = parseSinf(buildSinf("avc1", TENC))
assert.deepEqual(sinf, { format: "avc1", scheme: "cenc", tenc: TENC })
assert.throws(() => parseTenc(fromHex("00000000" + "0000" + "01" + "05" + KID)), /IV size 5/)
assert.throws(() => parseTenc(fromHex("01000000" + "0000" + "01" + "08" + KID)), /version 1/)
assert.equal(buildSenc(ENTRIES).length, 82)
assert.deepEqual(readSenc(SENC, 8, SIZES), ENTRIES)
// audio: no subsamples, the whole sample is encrypted, senc has only IVs
const audio = ENTRIES.map((e) => ({ iv: e.iv, subsamples: null }))
assert.deepEqual(readSenc(buildSenc(audio), 8, [10, 20, 30]), audio)
assert.equal(buildSenc(audio).length, 16 + 24)
// the malformed ones
assert.equal(tryRead(FAULTS[0]), "ok")
assert.equal(tryRead(FAULTS[1]), "sample 1: subsamples cover 49 bytes, sample is 52 bytes")
assert.equal(tryRead(FAULTS[2]), "sample 0: subsamples cover 4062869512 bytes, sample is 50 bytes")
assert.equal(tryRead(FAULTS[3]), "senc has 2 entries but the track has 3 samples")
assert.match(tryRead(FAULTS[4]), /^sample 2: senc ends 7 bytes too early$/)
assert.match(String(((): string => { try { readSenc(buildSenc(audio), 16, [1, 2, 3]) } catch (e) { return (e as Error).message } return "" })()), /senc ends 24 bytes too early|too early/)
assert.match(((): string => { try { readSenc(buildSenc(audio.map((e) => ({ iv: [...e.iv, ...e.iv], subsamples: null }))), 8, [1, 2, 3]) } catch (e) { return (e as Error).message } return "" })(), /24 bytes left over after 3 samples/)
// the whole fragment round trip, and saiz / saio
assert.deepEqual(walkBoxes(FRAGMENT.bytes).map((x) => x.type), ["moof", "mfhd", "traf", "tfhd", "tfdt", "trun", "saiz", "saio", "senc", "mdat"])
assert.deepEqual(decryptFragment(FRAGMENT.bytes, KEY, 8).map((s) => toHex(s)), CLEAR.map((s) => toHex(s.bytes)))
{
  const all = walkBoxes(FRAGMENT.bytes), at = (t: string) => all.find((x) => x.type === t)!
  assert.deepEqual(parseSaiz(FRAGMENT.bytes.slice(at("saiz").start, at("saiz").end)), [26, 26, 26].map((_, i) => 8 + 2 + 6 * ENTRIES[i].subsamples!.length))
  const off = parseSaio(FRAGMENT.bytes.slice(at("saio").start, at("saio").end))
  assert.equal(toHex(FRAGMENT.bytes.slice(off, off + 8)), IV0) // saio points at the first IV, counted from the start of the moof
  assert.equal(be32(FRAGMENT.bytes, at("trun").payload + 8), at("moof").size + 8) // trun's data offset: the first sample byte, just after the mdat header
  assert.equal(text(FRAGMENT.bytes.slice(FRAGMENT.mdatStart + 4, FRAGMENT.mdatStart + 8)), "mdat")
}
assert.equal(buildSaiz(ENTRIES, 8).length, 8 + 4 + 1 + 4 + 3) // header, version+flags, default size, count, one byte per sample
assert.equal(buildSaio(1234).length, 20)

// --- 4. the real file from ffmpeg ------------------------------------------------------------------------------------------------------------
{
  const f = ENC_MP4, c = CLEAR_MP4
  const all = walkBoxes(f), at = (t: string) => all.find((x) => x.type === t)!
  // sinf sits inside encv inside stsd, which walkBoxes does not open: find it by name
  const sinfAt = f.findIndex((_, i) => text(f.slice(i, i + 4)) === "sinf") - 4
  const info = parseSinf(f.slice(sinfAt, sinfAt + be32(f, sinfAt)))
  assert.deepEqual(info, { format: "avc1", scheme: "cenc", tenc: { isProtected: 1, ivSize: 8, kid: KID } })
  // sample table of the plain file: one chunk, samples one after another
  const stsz = at("stsz"), stco = at("stco")
  const n = be32(f, stsz.payload + 8)
  const sizes = Array.from({ length: n }, (_, i) => be32(f, stsz.payload + 12 + 4 * i))
  assert.equal(be32(f, stco.payload + 4), 1)
  assert.equal(be32(f, at("stsc").payload + 4), 1)
  const encAt = be32(f, stco.payload + 8)
  const clearAll = walkBoxes(c), clearAt = be32(c, clearAll.find((x) => x.type === "stco")!.payload + 8)
  const senc = at("senc")
  const entries = readSenc(f.slice(senc.start, senc.end), 8, sizes)
  assert.equal(n, 8)
  let eo = encAt, co = clearAt
  const ivs = new Set<string>()
  entries.forEach((e, i) => {
    const encSample = f.slice(eo, eo + sizes[i]), clearSample = c.slice(co, co + sizes[i])
    assert.equal(toHex(cencSample(encSample, KEY, e)), toHex(clearSample), `sample ${i}`) // decrypting reproduces what ffmpeg wrote clear
    assert.equal(toHex(cencSample(clearSample, KEY, e)), toHex(encSample), `sample ${i} encrypt`) // and encrypting reproduces ffmpeg's bytes
    assert.ok(e.subsamples!.every((s) => s.clear === 5)) // 4-byte NAL length + 1 header byte
    ivs.add(toHex(e.iv))
    eo += sizes[i]; co += sizes[i]
  })
  assert.equal(ivs.size, 8)
  entries.slice(1).forEach((e, i) => assert.equal(BigInt("0x" + toHex(e.iv)) - BigInt("0x" + toHex(entries[i].iv)), 1n)) // ffmpeg's IVs go up by one per sample (an ffmpeg choice, not a requirement)
  // saio / saiz as ffmpeg writes them: sizes per entry, offset to the first IV
  const saiz = parseSaiz(f.slice(at("saiz").start, at("saiz").end))
  assert.deepEqual(saiz, entries.map((e) => 8 + 2 + 6 * e.subsamples!.length))
  assert.equal(parseSaio(f.slice(at("saio").start, at("saio").end)), senc.payload + 8)
  // the keystream continues across a sample's NAL units in the real file too (a restart would not reproduce ffmpeg's bytes)
  const multi = entries.findIndex((e) => e.subsamples!.length > 1 && e.subsamples![0].prot % 16 !== 0)
  assert.ok(multi >= 0)
  {
    const o = encAt + sizes.slice(0, multi).reduce((a, x) => a + x, 0), chunk = f.slice(o, o + sizes[multi]), want = c.slice(clearAt + (o - encAt), clearAt + (o - encAt) + sizes[multi])
    assert.notEqual(toHex(cencSampleRestart(chunk, KEY, entries[multi])), toHex(want)) // restarting the counter per NAL unit would not decrypt ffmpeg's file
  }
  console.log(`  fixture: ${n} samples, ${entries.reduce((a, e) => a + e.subsamples!.length, 0)} subsamples; first multi-NAL sample with unaligned first range: ${multi}`)
}

// --- 5. ffmpeg's own decryption of the same file (skipped when ffmpeg is not installed) ---------------------------------------------------------------------
{
  const dir = mkdtempSync(path.join(tmpdir(), "cencbox-"))
  const enc = path.join(dir, "enc.mp4"), clr = path.join(dir, "clear.mp4")
  writeFileSync(enc, Buffer.from(ENC_MP4)); writeFileSync(clr, Buffer.from(CLEAR_MP4))
  const run = (args: string[]) => spawnSync("ffmpeg", ["-v", "error", ...args], { maxBuffer: 1 << 24 })
  const probe = spawnSync("ffmpeg", ["-version"])
  if (probe.status !== 0) console.log("skip ffmpeg cross-check (ffmpeg not installed)")
  else {
    const a = run(["-decryption_key", KEY, "-i", enc, "-c", "copy", "-f", "h264", "-"]), b = run(["-i", clr, "-c", "copy", "-f", "h264", "-"])
    assert.equal(a.status, 0); assert.equal(b.status, 0)
    assert.ok(a.stdout.length > 1000)
    assert.ok(a.stdout.equals(b.stdout), "ffmpeg's decryption of the fixture equals the clear stream")
    console.log(`  ffmpeg ${a.stdout.length} bytes decrypted = clear`)
  }
}


// --- numbers the lesson prints ---------------------------------------------------------------------------------------------------------------------
assert.equal(text(SINF.slice(52, 56)), "tenc") // the tenc box starts 48 bytes into the sinf box: sinf header 8, frma 12, schm 20, schi header 8
assert.equal(be32(SINF, 48), 32)
assert.deepEqual(parseTenc(SINF.slice(56, 80)), TENC)
assert.deepEqual(keystreamStart(CLEAR[1].subsamples, 1), [1, 6]) // the what's-next challenge: sample 1, second subsample
assert.equal(CLEAR.map((c) => c.subsamples.reduce((a, x) => a + x.prot, 0)).join(), "40,42,42")
// counter mode has no integrity: flipping one ciphertext bit flips exactly the same plaintext bit
{
  const tampered = ENCRYPTED[0].slice(); tampered[10] ^= 0x01
  const plain = cencSample(tampered, KEY, ENTRIES[0])
  assert.deepEqual(plain.map((b, i) => b ^ CLEAR[0].bytes[i]).map((d, i) => (i === 10 ? d : d === 0 ? 0 : -1)), [...Array(50)].map((_, i) => (i === 10 ? 1 : 0)))
}

console.log("cencbox: all checks passed")
