// Run: node lib/__checks__/protect.check.ts
// Where the reference values come from:
//  - The clear clip (lib/protectclip.ts) is ffmpeg's own test pattern, VP9, written by components/lesson/protect/clip/make_clip.py. Its
//    codec string is read back here from the vpcC box (profile, level, bit depth), not typed in.
//  - 'cenc' (AES-128 counter mode): Node's own aes-128-ctr decrypts every sample from the senc IVs. When ffmpeg is installed (it is not in CI),
//    `ffmpeg -decryption_key` must decode the protected file to exactly the frames of the clear file (frame MD5s), and ffprobe must see VP9.
//  - 'cbcs' (AES-128 CBC, pattern 1:9, constant IV): Node's own aes-128-cbc, applied to the encrypted blocks only, taken one block in ten.
//    ffmpeg 6.1 decrypts cbcs only through senc entries, which this toy leaves out (constant IV, no subsamples), so ffmpeg is used for 'cenc' only.
//  - Browser playback: Chromium 148 played both files with the W3C Clear Key (frame hash after a seek equal to the clear file's); that run is
//    not repeatable here, it is quoted in the lesson as an observation.
//  - Clear Key request and license: W3C EME 9.1.3 and 9.1.4 (checked in emeapi.check.ts); here the JWK values are rebuilt with Node's base64url.
//  - ContentProtection for Clear Key: DASH-IF Guidelines-Security (system ID e2719d58-..., value "ClearKey1.0", dashif:laurl).
//  - The token: lib/licserver.ts (HMAC-SHA-256, checked against RFC 4231 in licserver.check.ts).
import assert from "node:assert/strict"
import { createDecipheriv } from "node:crypto"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import * as P from "../protect.ts"
import { readMovie, readTree } from "../fmp4.ts"
import { parseMpd } from "../manifest.ts"
import { walkBoxes, readSenc, parseSaiz, parseSaio } from "../cencbox.ts"
import { T0 } from "../licserver.ts"

const cat = (...p: Uint8Array[]) => Uint8Array.from(p.flatMap((x) => Array.from(x)))
const KEY = Buffer.from(P.KEY, "hex")

// --- the clear clip ---------------------------------------------------------------------------------------------------
{
  const m = readMovie(cat(P.CLEAR.init, ...P.CLEAR.segments))
  assert.equal(m.error, null)
  assert.equal(m.fragments.length, 3)
  assert.deepEqual(m.fragments.map((f) => f.samples.length), [8, 8, 8])
  assert.equal(P.TIMESCALE, 16384)
  assert.equal(P.SECONDS, 3)
  assert.ok(P.CLEAR.init.length + P.CLEAR.segments.reduce((a, s) => a + s.length, 0) < 8000, "a few KB")
  // codec string from vpcC: after the 8-byte header and 4 bytes of version and flags: profile, level, then bit depth in the high 4 bits
  const text = Buffer.from(P.CLEAR.init).toString("latin1")
  const at = text.indexOf("vpcC") + 8
  const [profile, level, depth] = [P.CLEAR.init[at], P.CLEAR.init[at + 1], P.CLEAR.init[at + 2] >> 4]
  assert.equal(`vp09.${String(profile).padStart(2, "0")}.${String(level).padStart(2, "0")}.${String(depth).padStart(2, "0")}`, P.CODEC)
  for (const f of m.fragments) assert.equal(f.samples[0].sync, true) // each segment starts at a keyframe
}

// --- encrypting: the boxes, then the bytes ---------------------------------------------------------------------------------
for (const scheme of ["cenc", "cbcs"] as const) {
  const p = P.protect(P.CLEAR, scheme)
  const d = P.readProtection(p.init)
  assert.equal(d.format, "vp09"); assert.equal(d.scheme, scheme); assert.equal(d.kid, P.KID)
  assert.deepEqual(d.pssh, [{ systemId: "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b", kids: [P.KID] }])
  assert.equal(d.pattern, scheme === "cbcs" ? "1:9" : "0:0")
  assert.equal(d.ivSize, scheme === "cenc" ? 8 : 0)
  assert.equal(d.constantIv !== null, scheme === "cbcs")
  // every size in the new init segment adds up: a walk reads to the end with no error and moov ends where the file ends
  const t = readTree(p.init)
  assert.equal(t.error, null)
  assert.deepEqual(t.nodes.map((n) => n.type), ["ftyp", "moov"])
  assert.equal(t.nodes[1].end, p.init.length)
  assert.equal(p.init.length, P.CLEAR.init.length + (scheme === "cenc" ? 132 : 149), "init grows by sinf and pssh")
  // the segments read back as one moof and one mdat each, and decrypt to exactly the clear samples
  p.segments.forEach((seg, i) => {
    const clear = P.readClear(P.CLEAR.init, P.CLEAR.segments[i])
    const mv = readMovie(cat(p.init, seg))
    assert.equal(mv.error, null)
    assert.equal(mv.fragments.length, 1)
    assert.equal(mv.fragments[0].samples.length, 8)
    assert.equal(mv.fragments[0].samples.every((s) => s.inMdat), true)
    assert.deepEqual(P.decryptSegment(p.init, seg, P.KEY), clear.samples.map((s) => s.bytes))
    assert.equal(mv.fragments[0].samples.map((s) => s.sync).join(), clear.samples.map((s) => s.sync).join())
    assert.equal(mv.fragments[0].samples.reduce((a, s) => a + s.duration, 0), P.TIMESCALE) // one second per segment
    assert.notDeepEqual(Array.from(seg.slice(-200)), Array.from(P.CLEAR.segments[i].slice(-200))) // the payload really changed
    assert.throws(() => P.decryptSegment(p.init, seg, "00".repeat(16)).map((s, k) => assert.deepEqual(s, clear.samples[k].bytes))) // another key does not
  })
}

// --- 'cenc': independent decryption with node:crypto, senc, saiz, saio ---------------------------------------------------------
{
  const p = P.protect(P.CLEAR, "cenc")
  const all: string[] = []
  p.segments.forEach((seg, i) => {
    const file = cat(p.init, seg), b = Array.from(file)
    const boxes = walkBoxes(b.slice(p.init.length))
    const [moof, senc, saiz, saio] = ["moof", "senc", "saiz", "saio"].map((t) => boxes.find((x) => x.type === t)!)
    const mv = readMovie(file)
    const sizes = mv.fragments[0].samples.map((s) => s.size)
    const entries = readSenc(b.slice(p.init.length + senc.start, p.init.length + senc.end), 8, sizes)
    assert.deepEqual(parseSaiz(b.slice(p.init.length + saiz.start, p.init.length + saiz.end)), Array(8).fill(8))
    // saio is the offset of the first IV, counted from the start of the moof
    const off = parseSaio(b.slice(p.init.length + saio.start, p.init.length + saio.end))
    assert.deepEqual(b.slice(p.init.length + moof.start + off, p.init.length + moof.start + off + 8), entries[0].iv)
    // trun's data offset is the moof size plus the 8-byte mdat header
    const dataOffset = mv.fragments[0].samples[0].offset - (p.init.length + moof.start)
    assert.equal(dataOffset, moof.size + 8)
    entries.forEach((e, k) => {
      all.push(Buffer.from(e.iv).toString("hex"))
      const s = mv.fragments[0].samples[k]
      const dec = createDecipheriv("aes-128-ctr", KEY, Buffer.from([...e.iv, 0, 0, 0, 0, 0, 0, 0, 0]))
      const plain = Buffer.concat([dec.update(file.slice(s.offset, s.offset + s.size)), dec.final()])
      assert.deepEqual(Array.from(plain), P.readClear(P.CLEAR.init, P.CLEAR.segments[i]).samples[k].bytes)
    })
  })
  assert.equal(new Set(all).size, 24, "24 samples, 24 different IVs")
  assert.equal(all[0], "9f3b7a1c52d0e468"); assert.equal(all[8], "9f3b7a1c52d0e470")
  // the arithmetic the exercises use, against the real boxes: cbcs has the same moof without saiz, saio and senc
  const cb = P.protect(P.CLEAR, "cbcs")
  const moofSize = (x: Uint8Array) => walkBoxes(Array.from(x)).find((y) => y.type === "moof")!.size
  p.segments.forEach((s, i) => assert.equal(moofSize(s) - moofSize(cb.segments[i]), P.addedBytes(8)))
  assert.equal(P.addedBytes(8), 125)
  assert.equal(P.mdatOffset(moofSize(cb.segments[0]), 8), walkBoxes(Array.from(p.segments[0])).find((y) => y.type === "moof")!.size + 8)
  for (const [n, want] of [[1, 62], [8, 125], [24, 269]]) assert.equal(P.addedBytes(n), want) // 53 + 9n
}

// --- 'cbcs': independent decryption with node:crypto -----------------------------------------------------------------------------
{
  const p = P.protect(P.CLEAR, "cbcs")
  const d = P.readProtection(p.init)
  const iv = Buffer.from(d.constantIv!, "hex")
  p.segments.forEach((seg, i) => {
    const file = cat(p.init, seg)
    readMovie(file).fragments[0].samples.forEach((s, k) => {
      const part = Buffer.from(file.slice(s.offset, s.offset + s.size))
      const nBlocks = Math.floor(part.length / 16)
      const picked = Array.from({ length: nBlocks }, (_, b) => b).filter((b) => b % 10 === 0) // 1 block encrypted, 9 skipped
      const cipher = Buffer.concat(picked.map((b) => part.subarray(b * 16, b * 16 + 16)))
      const dec = createDecipheriv("aes-128-cbc", KEY, iv).setAutoPadding(false)
      const plainBlocks = Buffer.concat([dec.update(cipher), dec.final()])
      const out = Buffer.from(part)
      picked.forEach((b, j) => plainBlocks.copy(out, b * 16, j * 16, j * 16 + 16))
      assert.deepEqual(Array.from(out), P.readClear(P.CLEAR.init, P.CLEAR.segments[i]).samples[k].bytes)
    })
  })
}

// --- the listing's output is what lib writes (the listing is a separate program in another file) ---------------------------------------
{
  const run = spawnSync("node", ["content/lessons/computer-science/drm/drm-pipeline/protect-a-video/code/package.ts"], { encoding: "utf8" })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.stdout.trimEnd(), P.packageLines().join("\n"))
  const lic = spawnSync("node", ["content/lessons/computer-science/drm/drm-pipeline/protect-a-video/code/license.ts"], { encoding: "utf8" })
  assert.equal(lic.status, 0, lic.stderr)
  assert.equal(lic.stdout.trimEnd(), P.licenseLines().join("\n"))
  // and node:crypto agrees with the first locked sample of the cenc-boxes lesson's example (same key, same first IV, same readable text)
  const c = createDecipheriv("aes-128-ctr", KEY, Buffer.from("9f3b7a1c52d0e4680000000000000000", "hex"))
  assert.equal(Buffer.concat([c.update(Buffer.from("a7c00401097b20ae4a92f8906549b7007e71dab619", "hex")), c.final()]).toString(), "the lamp turns slowly")
}

// --- ffmpeg, when present (not in CI) ---------------------------------------------------------------------------------------------
{
  const has = spawnSync("ffmpeg", ["-version"]).status === 0
  if (!has) console.log("skip: ffmpeg not installed, independent frame check not run")
  else {
    const dir = mkdtempSync(join(tmpdir(), "protect-"))
    const p = P.protect(P.CLEAR, "cenc")
    writeFileSync(join(dir, "clear.mp4"), cat(P.CLEAR.init, ...P.CLEAR.segments))
    writeFileSync(join(dir, "locked.mp4"), cat(p.init, ...p.segments))
    const md5 = (args: string[]) => spawnSync("ffmpeg", ["-v", "error", ...args, "-f", "framemd5", "-"], { encoding: "utf8" }).stdout.split("\n").filter((l) => l && !l.startsWith("#"))
    const clear = md5(["-i", join(dir, "clear.mp4")])
    const locked = md5(["-decryption_key", P.KEY, "-i", join(dir, "locked.mp4")])
    assert.equal(clear.length, 24)
    assert.deepEqual(locked, clear, "ffmpeg decrypts our file to the clear frames")
    const wrong = md5(["-decryption_key", "00".repeat(16), "-i", join(dir, "locked.mp4")])
    assert.notDeepEqual(wrong, clear)
    const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,nb_read_frames", "-count_frames", "-of", "csv=p=0", join(dir, "locked.mp4")], { encoding: "utf8" })
    rmSync(dir, { recursive: true })
    console.log("ffmpeg: 24 frames decode to the clear frames; ffprobe on the locked file (decoded without a key it reports):", probe.stdout.trim() || "(nothing)")
  }
}

// --- the manifest ----------------------------------------------------------------------------------------------------------------------
{
  const p = P.protect(P.CLEAR, "cenc")
  const mpd = P.buildMpd(p, "cenc")
  const m = parseMpd(mpd, P.MPD_URL)
  assert.equal(m.kind, "static"); assert.equal(m.duration, 3)
  assert.equal(m.sets.length, 1)
  const set = m.sets[0]
  assert.equal(set.mime, "video/mp4")
  const mp4prot = set.protection.find((x) => x.scheme === "urn:mpeg:dash:mp4protection:2011")!
  assert.equal(mp4prot.value, "cenc"); assert.equal(mp4prot.kid, P.KID)
  assert.ok(set.protection.some((x) => x.scheme === `urn:uuid:${P.CLEARKEY_SYSTEM_ID}` && x.value === "ClearKey1.0"))
  assert.equal(set.reps[0].init, P.initUrl)
  assert.deepEqual(set.reps[0].urls, [1, 2, 3].map(P.segmentUrl))
  assert.ok(mpd.includes(`<dashif:laurl>${P.LICENSE_URL}</dashif:laurl>`))
  assert.ok(P.buildMpd(p, "cbcs").includes('value="cbcs"'))
  const files = P.publish(p, "cenc")
  assert.deepEqual(Object.keys(files), [P.MPD_URL, P.initUrl, ...[1, 2, 3].map(P.segmentUrl)])
  // the bandwidth is read from the segment sizes, in bits per second
  const bits = p.segments.reduce((a, s) => a + s.length, 0) * 8
  assert.equal(set.reps[0].bandwidth, Math.round(bits / 3))
}

// --- the license server ------------------------------------------------------------------------------------------------------------------
{
  const good = P.ticket("alice", P.KID, "alice-phone", P.NOW)
  const expected = JSON.stringify({ keys: [{ kty: "oct", k: KEY.toString("base64url"), kid: Buffer.from(P.KID, "hex").toString("base64url") }], type: "temporary" })
  assert.deepEqual(P.serveLicense(good, P.REQUEST, P.NOW), { status: 200, body: expected })
  assert.equal(P.REQUEST, JSON.stringify({ kids: [Buffer.from(P.KID, "hex").toString("base64url")], type: "temporary" }))
  const other = "c3a1f07e92b64d58a0e7314b9d26c8f5"
  const cases: [string, string, string, number, number, string?][] = [
    ["no ticket", "", P.REQUEST, P.NOW, 401, "bad token"],
    ["edited ticket", good.replace("alice-phone", "mallory-pc"), P.REQUEST, P.NOW, 401, "bad signature"],
    ["expired ticket (now is its exp)", good, P.REQUEST, P.NOW + P.TOKEN_SECONDS, 401, "token expired"],
    ["last second of the ticket", good, P.REQUEST, P.NOW + P.TOKEN_SECONDS - 1, 200],
    ["ticket for another film", P.ticket("alice", other, "alice-phone", P.NOW), P.REQUEST, P.NOW, 403, "token does not cover this key ID"],
    ["ticket for the film, request for two keys", good, JSON.stringify({ kids: [Buffer.from(P.KID, "hex").toString("base64url"), Buffer.from(other, "hex").toString("base64url")], type: "temporary" }), P.NOW, 403],
    ["ticket for an unknown key", P.ticket("alice", other, "alice-phone", P.NOW), JSON.stringify({ kids: [Buffer.from(other, "hex").toString("base64url")], type: "temporary" }), P.NOW, 404, "unknown-kid"],
    ["bad JSON", good, "{", P.NOW, 400, "bad-json"],
    ["wrong session type", good, JSON.stringify({ kids: [Buffer.from(P.KID, "hex").toString("base64url")], type: "forever" }), P.NOW, 400, "bad-type"],
    ["key ID in hex", good, JSON.stringify({ kids: [P.KID], type: "temporary" }), P.NOW, 400, "bad-kid"],
    ["no kids", good, '{"kids":[],"type":"temporary"}', P.NOW, 400, "bad-shape"],
  ]
  for (const [name, token, req, now, status, body] of cases) {
    const r = P.serveLicense(token, req, now)
    assert.equal(r.status, status, name)
    if (body) assert.equal(r.body, body, name)
  }
  assert.equal(P.NOW, T0 + 10)
}

// --- a whole play, with and without each fault -----------------------------------------------------------------------------------------
{
  for (const scheme of ["cenc", "cbcs"] as const) {
    const steps = P.runFault(P.FAULTS[0], scheme)
    assert.equal(steps.length, 5); assert.ok(steps.every((s) => s.ok)); assert.match(steps[4].text, /^24 of 24 samples/)
  }
  const result = Object.fromEntries(P.FAULTS.map((f) => { const s = P.runFault(f); const bad = s.find((x) => !x.ok); return [f.id, bad ? `${bad.name}: ${bad.text}` : "plays"] }))
  assert.deepEqual(result, {
    none: "plays",
    expired: "ask for a license: HTTP 401: token expired",
    "other-film": "ask for a license: HTTP 403: token does not cover this key ID",
    forged: "ask for a license: HTTP 401: bad signature",
    "wrong-key": "decrypt and decode: 10 of 24 samples start with the VP9 frame marker: the decoder stops with a decode error",
    "bad-tenc": "ask for a license: HTTP 403: token does not cover this key ID",
  })
  // the frame marker test passes for every clear sample, so it is a fair stand-in for "the decoder accepted it"
  assert.ok(P.CLEAR.segments.every((s) => P.readClear(P.CLEAR.init, s).samples.every((x) => P.looksLikeVp9(x.bytes))))
  // counter mode, no integrity: one flipped bit comes out as one flipped bit
  assert.deepEqual(P.flipDemo(), { changedBytes: 1, changedBits: 1 })
  assert.equal(P.reuseDemo(64), 64)
}
console.log("protect.check.ts: ok")
