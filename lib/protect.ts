// "Protect a video end to end": the whole toy pipeline in one file. A clear fragmented MP4 (made by ffmpeg from a test pattern,
// lib/protectclip.ts) goes in; an encrypted init segment, encrypted media segments, a DASH manifest and a Clear Key license
// server come out; a player can fetch them and play. Every box and cipher comes from the lessons' own libraries:
// lib/fmp4.ts (reading boxes), lib/cencbox.ts ('cenc', AES-CTR), lib/cbcs.ts ('cbcs', AES-CBC pattern), lib/emeapi.ts (the Clear Key
// request and license), lib/licserver.ts (the entitlement token). Not a packager for real films: see the lesson's expert level.
import { CLEAR_INIT_B64, CLEAR_SEGMENTS_B64 } from "./protectclip.ts"
import { child, readMovie, readTree, u32 as rd32 } from "./fmp4.ts"
import {
  KEY, KID, COMMON_SYSTEM_ID, box, fullBox, buildPssh, buildSaiz, buildSaio, buildSenc, buildSinf, buildTenc, cencSample, ivFor, readSenc, u32, walkBoxes,
  ascii, type Bytes, type SencEntry,
} from "./cencbox.ts"
import { CONST_IV, TENC1, VIDEO_PATTERN, buildTenc1, cbcsSample, parseTenc1 } from "./cbcs.ts"
import { b64urlDecode, b64urlEncode, bytesToHex, hexToBytes, makeLicense, parseRequest, readLicense, requestBody } from "./emeapi.ts"
import { parseMpd } from "./manifest.ts"
import { T0, mint, verify } from "./licserver.ts"

export { KEY, KID }
export type Scheme = "cenc" | "cbcs"

// --- step 1 and 2: the clear clip, packaged -----------------------------------------------------------------------
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export type Packaged = { init: Uint8Array; segments: Uint8Array[] }
export const CLEAR: Packaged = { init: fromB64(CLEAR_INIT_B64), segments: CLEAR_SEGMENTS_B64.map(fromB64) }
export const CODEC = 'vp09.00.10.08' // what the encoder wrote (read back from the init segment in the check)
export const MIME = `video/mp4; codecs="${CODEC}"`
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => Array.from(p)))
const bytes = (b: ArrayLike<number>) => Uint8Array.from(b as number[])

export type ClearSample = { bytes: Bytes; duration: number; sync: boolean }
export type ClearSegment = { sequence: number; track: number; start: number; samples: ClearSample[] }
/** Read one clear media segment: its samples, each with the bytes the decoder will want, and where the segment starts in time. */
export function readClear(init: Uint8Array, seg: Uint8Array): ClearSegment {
  const file = join(init, seg)
  const m = readMovie(file)
  if (m.error || m.fragments.length !== 1) throw new Error(m.error ?? "a media segment holds exactly one moof")
  const f = m.fragments[0]
  return {
    sequence: f.sequence, track: f.samples[0].track, start: f.samples[0].dts,
    samples: f.samples.map((s) => ({ bytes: Array.from(file.slice(s.offset, s.offset + s.size)), duration: s.duration, sync: s.sync })),
  }
}
export const TIMESCALE = readMovie(join(CLEAR.init, CLEAR.segments[0])).timescales[1] // ticks per second
export const SECONDS = CLEAR.segments.reduce((a, s) => a + readClear(CLEAR.init, s).samples.reduce((x, y) => x + y.duration, 0), 0) / TIMESCALE

// --- step 3: encrypt the samples, write the boxes ---------------------------------------------------------------------
const SYNC_FLAGS = 0x02000000, NON_SYNC_FLAGS = 0x01010000 // the two sample_flags values ffmpeg writes: a keyframe, and a frame that needs earlier ones
export const IV_SIZE = 8

/** The init segment with the protection added: vp09 becomes encv with a sinf inside (frma = the real format, schm = the scheme, tenc = key ID and IV rules), and a pssh sits in moov. */
export function protectInit(init: Uint8Array, scheme: Scheme): Uint8Array {
  const t = readTree(init)
  const moov = t.nodes.find((n) => n.type === "moov")
  if (!moov) throw new Error("no moov")
  const path = [moov]
  for (const name of ["trak", "mdia", "minf", "stbl", "stsd"]) path.push(child(path[path.length - 1], name) ?? (() => { throw new Error(`no ${name}`) })())
  const stsd = path[path.length - 1]
  const entryStart = stsd.start + 16 // box header 8, version and flags 4, entry count 4
  const entryEnd = entryStart + rd32(init, entryStart)
  const format = String.fromCharCode(...init.slice(entryStart + 4, entryStart + 8))
  const tenc = scheme === "cenc" ? buildTenc({ isProtected: 1, ivSize: IV_SIZE, kid: KID }) : buildTenc1(TENC1)
  const sinf = scheme === "cenc" ? buildSinf(format, { isProtected: 1, ivSize: IV_SIZE, kid: KID }) : box("sinf", box("frma", ascii(format)), fullBox("schm", 0, 0, ascii("cbcs"), u32(0x00010000)), box("schi", tenc))
  const pssh = buildPssh({ version: 1, systemId: COMMON_SYSTEM_ID, kids: [KID], data: [] })
  const out = Array.from(join(init.slice(0, entryEnd), bytes(sinf), init.slice(entryEnd, moov.end), bytes(pssh), init.slice(moov.end)))
  const grow = (at: number, by: number) => { const n = rd32(Uint8Array.from(out), at) + by; out.splice(at, 4, ...u32(n)) }
  grow(entryStart, sinf.length)
  for (const n of path) grow(n.start, sinf.length + (n === moov ? pssh.length : 0))
  out.splice(entryStart + 4, 4, ...ascii("encv"))
  return Uint8Array.from(out)
}

/** The IVs of one segment's samples, counting on from the segment's first sample number (a counter keeps them from repeating under this key). */
export const sampleIv = (n: number): Bytes => ivFor(n)

/** A media segment from samples that are already encrypted: moof (mfhd, traf with tfhd, tfdt, trun and, for 'cenc', saiz, saio and senc) then mdat. Offsets are worked out in two passes. */
export function buildMediaSegment(enc: Bytes[], info: { duration: number; sync: boolean }[], entries: SencEntry[], head: { sequence: number; track: number; start: number }, withSenc: boolean): Uint8Array {
  const mk = (dataOffset: number, saioOffset: number) => {
    const trun = fullBox("trun", 0, 0x000701, u32(enc.length), u32(dataOffset), enc.flatMap((e, i) => [...u32(info[i].duration), ...u32(e.length), ...u32(info[i].sync ? SYNC_FLAGS : NON_SYNC_FLAGS)]))
    const aux = withSenc ? [buildSaiz(entries, IV_SIZE), buildSaio(saioOffset), buildSenc(entries)] : []
    return box("moof", fullBox("mfhd", 0, 0, u32(head.sequence)), box("traf", fullBox("tfhd", 0, 0x020000, u32(head.track)), fullBox("tfdt", 0, 0, u32(head.start)), trun, ...aux))
  }
  const size = mk(0, 0).length
  const senc = withSenc ? walkBoxes(mk(size + 8, 0)).find((x) => x.type === "senc")! : null
  const moof = mk(size + 8, senc ? senc.payload + 8 : 0) // data starts after the mdat's 8-byte header; saio points at the first IV, counted from the moof's start
  return bytes([...moof, ...box("mdat", enc.flat())])
}

/** One media segment of the clip, encrypted. `first` is the number of its first sample in the whole stream (so no IV is used twice). */
export function protectSegment(init: Uint8Array, seg: Uint8Array, scheme: Scheme, first: number): Uint8Array {
  const c = readClear(init, seg)
  const entries: SencEntry[] = c.samples.map((_, i) => ({ iv: sampleIv(first + i), subsamples: null }))
  const enc = c.samples.map((s, i) => (scheme === "cenc" ? cencSample(s.bytes, KEY, entries[i]) : cbcsSample(s.bytes, KEY, CONST_IV, null, VIDEO_PATTERN, "encrypt")))
  return buildMediaSegment(enc, c.samples, entries, c, scheme === "cenc") // cbcs here has a constant IV and no subsamples, so there is nothing per sample to write
}

/** The whole clip, protected. */
export function protect(clear: Packaged, scheme: Scheme): Packaged {
  let first = 0
  const segments = clear.segments.map((s) => {
    const out = protectSegment(clear.init, s, scheme, first)
    first += readClear(clear.init, s).samples.length
    return out
  })
  return { init: protectInit(clear.init, scheme), segments }
}

// --- what a player reads back: the protection a file declares, and decryption with a key from a license ---------------
/** Every box of the four letters wanted anywhere in b, found by scanning for the type (walkBoxes does not open sample entries such as encv). Fine for a small init segment. */
function scanBoxes(b: Bytes): { type: string; start: number; payload: number; end: number }[] {
  const out = []
  for (let i = 4; i + 4 <= b.length; i++) {
    const type = String.fromCharCode(...b.slice(i, i + 4))
    if (!["frma", "schm", "tenc", "pssh"].includes(type)) continue
    const size = rd32(Uint8Array.from(b.slice(i - 4, i)), 0)
    out.push({ type, start: i - 4, payload: i + 4, end: i - 4 + size })
  }
  return out
}
export type Declared = { format: string; scheme: string; kid: string; ivSize: number; constantIv: string | null; pattern: string; pssh: { systemId: string; kids: string[] }[] }
/** What the init segment says about protection (read from the bytes, not from what we meant to write). */
export function readProtection(init: Uint8Array): Declared {
  const b = Array.from(init)
  const all = scanBoxes(b)
  const find = (t: string) => all.find((x) => x.type === t)
  const schm = find("schm"), frma = find("frma"), tenc = find("tenc")
  if (!schm || !frma || !tenc) throw new Error("not protected: no sinf with frma, schm and tenc")
  const t = parseTenc1(b.slice(tenc.payload, tenc.end))
  const hex = (x: Bytes) => x.map((v) => v.toString(16).padStart(2, "0")).join("")
  const pssh = all.filter((x) => x.type === "pssh").map((x) => {
    const id = hex(b.slice(x.payload + 4, x.payload + 20))
    const n = rd32(init, x.payload + 20)
    return { systemId: `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`, kids: Array.from({ length: n }, (_, i) => hex(b.slice(x.payload + 24 + 16 * i, x.payload + 40 + 16 * i))) }
  })
  return {
    format: String.fromCharCode(...b.slice(frma.payload, frma.end)), scheme: String.fromCharCode(...b.slice(schm.payload + 4, schm.payload + 8)),
    kid: t.kid, ivSize: t.ivSize, constantIv: t.constantIv ? hex(t.constantIv) : null, pattern: `${t.crypt}:${t.skip}`, pssh,
  }
}

/** What a player does with a key: take the samples out with trun, read senc (or the constant IV), decrypt each. */
export function decryptSegment(init: Uint8Array, seg: Uint8Array, key: string | Bytes): Bytes[] {
  const d = readProtection(init)
  const file = join(init, seg)
  const m = readMovie(file)
  if (m.error) throw new Error(m.error)
  const samples = m.fragments[0].samples
  const parts = samples.map((s) => Array.from(file.slice(s.offset, s.offset + s.size)))
  if (d.scheme === "cbcs") return parts.map((p) => cbcsSample(p, key, hexToBytes(d.constantIv!), null, VIDEO_PATTERN, "decrypt"))
  const b = Array.from(file)
  const senc = walkBoxes(b).find((x) => x.type === "senc")
  if (!senc) throw new Error("a 'cenc' segment without senc has no IVs")
  const entries = readSenc(b.slice(senc.start, senc.end), d.ivSize, samples.map((s) => s.size))
  return parts.map((p, i) => cencSample(p, key, entries[i]))
}

// --- step 4: the manifest -------------------------------------------------------------------------------------------------
export const CDN = "https://cdn.example.com/lighthouse-test/"
export const LICENSE_URL = "https://license.example.com/clearkey"
export const MPD_URL = CDN + "manifest.mpd"
export const CLEARKEY_SYSTEM_ID = "e2719d58-a985-b3c9-781a-b030af78d30e" // the DASH-IF Clear Key system ID, as listed in the manifests lesson
const kidUuid = `${KID.slice(0, 8)}-${KID.slice(8, 12)}-${KID.slice(12, 16)}-${KID.slice(16, 20)}-${KID.slice(20)}`
export const segmentUrl = (n: number) => `${CDN}seg_${n}.m4s`
export const initUrl = CDN + "init.mp4"

/** A DASH manifest: one video representation, segments named by a template, and the ContentProtection that points at the license server. */
export function buildMpd(p: Packaged, scheme: Scheme): string {
  const seconds = SECONDS
  const bits = p.segments.reduce((a, s) => a + s.length, 0) * 8
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:cenc="urn:mpeg:cenc:2013" xmlns:dashif="https://dashif.org/" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static" ' +
      `mediaPresentationDuration="PT${seconds}S" minBufferTime="PT1S">`,
    '  <Period id="1" start="PT0S">',
    '    <AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">',
    `      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="${scheme}" cenc:default_KID="${kidUuid}"/>`,
    `      <ContentProtection schemeIdUri="urn:uuid:${CLEARKEY_SYSTEM_ID}" value="ClearKey1.0">`,
    `        <dashif:laurl>${LICENSE_URL}</dashif:laurl>`,
    "      </ContentProtection>",
    `      <SegmentTemplate timescale="1000" duration="${Math.round(seconds / p.segments.length * 1000)}" startNumber="1" initialization="init.mp4" media="seg_$Number$.m4s"/>`,
    `      <Representation id="v1" bandwidth="${Math.round(bits / seconds)}" width="128" height="72" codecs="${CODEC}"/>`,
    "    </AdaptationSet>",
    "  </Period>",
    "</MPD>",
    "",
  ].join("\n")
}

/** Everything the CDN serves, by URL. Segment bytes are the encrypted ones. */
export function publish(p: Packaged, scheme: Scheme): Record<string, Uint8Array | string> {
  const files: Record<string, Uint8Array | string> = { [MPD_URL]: buildMpd(p, scheme), [initUrl]: p.init }
  p.segments.forEach((s, i) => { files[segmentUrl(i + 1)] = s })
  return files
}

// --- step 5: the license server -------------------------------------------------------------------------------------------
export const TOKEN_SECONDS = 300 // a ticket is good for five minutes, as in the license-servers lesson
export const NOW = T0 + 10 // the toy server's clock, so every run gives the same answers
/** The web service's side: it has checked that Alice rented the film and mints a short-lived ticket for one film and one device. */
export const ticket = (user: string, kid: string, device: string, now: number, jti = "tok-0001") => mint(user, kid, device, now + TOKEN_SECONDS, jti)

export type Reply = { status: number; body: string }
/** The license server: check the ticket, read the request, check that the ticket covers every key asked for, answer with a JWK Set. */
export function serveLicense(token: string, request: string, now: number, store: Record<string, string> = { [KID]: KEY }): Reply {
  const v = verify(token, now)
  if (!v.ok) return { status: 401, body: v.why }
  const r = parseRequest(request)
  if (!r.ok) return { status: 400, body: r.error }
  if (r.kids.some((k) => k !== v.c.kid)) return { status: 403, body: "token does not cover this key ID" }
  const l = makeLicense(request, store)
  return l.ok ? { status: 200, body: l.body } : { status: l.error === "unknown-kid" ? 404 : 400, body: l.error }
}
export const REQUEST = requestBody([KID], "temporary")
export const KID_B64 = b64urlEncode(hexToBytes(KID))

// --- step 6: a player, in code: the same steps the page runs against the real browser ---------------------------------------------------------
export type PlayStep = { name: string; text: string; ok: boolean }
/** VP9 frames start with the bits 10 (the frame marker). A decoder fed anything else stops. Random bytes pass this one time in four. */
export const looksLikeVp9 = (sample: Bytes) => (sample[0] >> 6) === 2

/**
 * What a player does, with no browser: read the manifest, read the init segment, ask for a license with the ticket, and
 * decrypt every sample with the key it was given. Each step says what happened; the first failed step stops the run.
 */
export function playSim(files: Record<string, Uint8Array | string>, token: string, now: number, store: Record<string, string> = { [KID]: KEY }): PlayStep[] {
  const steps: PlayStep[] = []
  const say = (name: string, text: string, ok = true) => { steps.push({ name, text, ok }); return ok }
  const mpd = parseMpd(files[MPD_URL] as string, MPD_URL)
  const rep = mpd.sets[0].reps[0]
  const protection = mpd.sets[0].protection.find((p) => p.scheme === "urn:mpeg:dash:mp4protection:2011")
  if (!say("read the manifest", `${mpd.duration} s, ${rep.urls.length} segments, default key ID ${protection?.kid}`)) return steps
  const init = files[rep.init] as Uint8Array
  const d = readProtection(init)
  say("read the init segment", `${d.format} is locked with '${d.scheme}', key ID ${d.kid}; a pssh box names the key ID, so the browser fires an encrypted event`)
  const reply = serveLicense(token, requestBody([d.kid], "temporary"), now, store)
  if (!say("ask for a license", `HTTP ${reply.status}: ${reply.status === 200 ? "a JWK Set with one key" : reply.body}`, reply.status === 200)) return steps
  const lic = readLicense(reply.body)
  if (!lic.ok) { say("hand it to the CDM", "the license is not a valid JWK Set", false); return steps }
  const k = JSON.parse(reply.body).keys.find((x: { kid: string }) => bytesToHex(b64urlDecode(x.kid) ?? []) === d.kid)
  const key = k ? (b64urlDecode(k.k) ?? []) : null
  if (!say("hand it to the CDM", key ? `key status for ${d.kid.slice(0, 8)}...: usable` : "no key for this key ID in the license", !!key)) return steps
  let total = 0, good = 0
  for (const u of rep.urls) {
    const samples = decryptSegment(init, files[u] as Uint8Array, key!)
    total += samples.length
    good += samples.filter(looksLikeVp9).length
  }
  say("decrypt and decode", `${good} of ${total} samples start with the VP9 frame marker${good === total ? ": the decoder gets real frames" : ": the decoder stops with a decode error"}`, good === total)
  return steps
}

/** The ways a pipeline breaks, each with the inputs to change. */
export type Fault = { id: string; label: string; token?: (now: number) => string; store?: Record<string, string>; files?: (f: Record<string, Uint8Array | string>) => Record<string, Uint8Array | string> }
const OTHER_KID = "c3a1f07e92b64d58a0e7314b9d26c8f5"
export const FAULTS: Fault[] = [
  { id: "none", label: "Nothing wrong" },
  { id: "expired", label: "The ticket is six minutes old", token: (now) => ticket("alice", KID, "alice-phone", now - 360) },
  { id: "other-film", label: "The ticket is for another film", token: (now) => ticket("alice", OTHER_KID, "alice-phone", now) },
  { id: "forged", label: "The ticket was edited (device changed)", token: (now) => ticket("alice", KID, "alice-phone", now).replace("alice-phone", "mallory-pc") },
  { id: "wrong-key", label: "The license server holds a different key for this key ID", store: { [KID]: "00112233445566778899aabbccddeeff" } },
  { id: "bad-tenc", label: "The packager wrote another film's key ID in tenc", files: (f) => ({ ...f, [initUrl]: swapKid(f[initUrl] as Uint8Array, KID, OTHER_KID) }) },
]
/** Replace every occurrence of one key ID with another in an init segment: what a packager's wrong configuration looks like in the bytes. */
export function swapKid(init: Uint8Array, from: string, to: string): Uint8Array {
  const a = hexToBytes(from), b = hexToBytes(to), out = Uint8Array.from(init)
  for (let i = 0; i + 16 <= out.length; i++) if (a.every((v, j) => out[i + j] === v)) out.set(b, i)
  return out
}
export function runFault(f: Fault, scheme: Scheme = "cenc"): PlayStep[] {
  const files = publish(protect(CLEAR, scheme), scheme)
  return playSim(f.files ? f.files(files) : files, f.token ? f.token(NOW) : ticket("alice", KID, "alice-phone", NOW), NOW, f.store)
}

/** CTR mode has no integrity: flip one ciphertext bit and exactly one plaintext bit flips, and nothing complains. */
export function flipDemo(): { changedBytes: number; changedBits: number } {
  const p = protect(CLEAR, "cenc")
  const seg = Uint8Array.from(p.segments[0])
  const before = decryptSegment(p.init, seg, KEY).flat()
  seg[seg.length - 100] ^= 0x01 // a byte inside the mdat
  const after = decryptSegment(p.init, seg, KEY).flat()
  const diff = before.map((v, i) => v ^ after[i]).filter((v) => v)
  return { changedBytes: diff.length, changedBits: diff.reduce((a, v) => a + v.toString(2).split("1").length - 1, 0) }
}
/** Two samples under the same IV: the ciphertexts XOR to the plaintexts XOR, with no key needed. Returns how many of the first n bytes agree. */
export function reuseDemo(n = 64): number {
  const a = CLEAR_SAMPLES[0], b = CLEAR_SAMPLES[1]
  const e = { iv: sampleIv(0), subsamples: null }
  const ca = cencSample(a, KEY, e), cb = cencSample(b, KEY, e)
  let same = 0
  for (let i = 0; i < n; i++) if ((ca[i] ^ cb[i]) === (a[i] ^ b[i])) same++
  return same
}
const CLEAR_SAMPLES = readClear(CLEAR.init, CLEAR.segments[0]).samples.map((s) => s.bytes)

// --- the listing's tiny example: three readable samples, packaged by hand ---------------------------------------------------------------
export const TOY_SAMPLES = ["the lamp turns slowly", "one flash every 10s", "keeper climbs 92 steps"]
const hexOf = (b: ArrayLike<number>) => Array.from(b as number[], (x) => x.toString(16).padStart(2, "0")).join("")
/** The lines the `package` listing prints in every language: what lib/protect.ts writes for the three toy samples. */
export function packageLines(): string[] {
  const clear = TOY_SAMPLES.map((s) => Array.from(s, (c) => c.charCodeAt(0)))
  const entries: SencEntry[] = clear.map((_, i) => ({ iv: sampleIv(i), subsamples: null }))
  const locked = clear.map((s, i) => cencSample(s, KEY, entries[i]))
  const seg = Array.from(buildMediaSegment(locked, clear.map((_, i) => ({ duration: 1000, sync: i === 0 })), entries, { sequence: 1, track: 1, start: 0 }, true))
  const tenc = buildTenc({ isProtected: 1, ivSize: IV_SIZE, kid: KID })
  const pssh = buildPssh({ version: 1, systemId: COMMON_SYSTEM_ID, kids: [KID], data: [] })
  const all = walkBoxes(seg)
  const get = (t: string) => all.find((x) => x.type === t)!
  const moof = get("moof"), mdat = get("mdat")
  const out = [`tenc ${tenc.length}: ${hexOf(tenc)}`, `pssh ${pssh.length}: ${hexOf(pssh)}`]
  TOY_SAMPLES.forEach((s, i) => out.push(`sample ${i}: iv ${hexOf(entries[i].iv)} clear "${s}" locked ${hexOf(locked[i])}`))
  for (const t of ["trun", "saiz", "saio", "senc", "mdat"]) out.push(`${t} ${get(t).size}: ${hexOf(seg.slice(get(t).start, get(t).end))}`)
  out.push(`segment ${seg.length} bytes: moof ${moof.size}, mdat ${mdat.size}`)
  const ivAt = get("senc").payload + 8
  out.push(`trun data offset ${moof.size + 8} = moof ${moof.size} + 8; saio offset ${ivAt - moof.start} points at ${hexOf(seg.slice(ivAt, ivAt + 8))}`)
  out.push(`unlocked: ${locked.map((l, i) => String.fromCharCode(...cencSample(l, KEY, entries[i]))).join(" | ")}`)
  return out
}

/** The lines the `license` listing prints in every language: lib/protect.ts's server given the same tickets and requests. */
export function licenseLines(): string[] {
  const OTHER = "c3a1f07e92b64d58a0e7314b9d26c8f5"
  const ask = (kids: string[], type = "temporary") => requestBody(kids, type)
  const good = ticket("alice", KID, "alice-phone", NOW)
  const first = serveLicense(good, ask([KID]), NOW)
  const out = [`ticket ${good}`, `request ${ask([KID])}`, `${first.status} ${first.body}`, `key back ${bytesToHex(b64urlDecode(JSON.parse(first.body).keys[0].k)!)}`]
  const cases: [string, string, string, number][] = [
    ["no ticket", "", ask([KID]), NOW],
    ["edited ticket", good.replace("alice-phone", "mallory-pc"), ask([KID]), NOW],
    ["expired ticket", good, ask([KID]), NOW + TOKEN_SECONDS],
    ["ticket for another film", ticket("alice", OTHER, "alice-phone", NOW, "tok-0002"), ask([KID]), NOW],
    ["two keys on one ticket", good, ask([KID, OTHER]), NOW],
    ["ticket for an unknown key", ticket("alice", OTHER, "alice-phone", NOW, "tok-0003"), ask([OTHER]), NOW],
    ["bad json", good, "{", NOW],
    ["wrong session type", good, ask([KID], "forever"), NOW],
    ["key ID in hex", good, JSON.stringify({ kids: [KID], type: "temporary" }), NOW],
    ["no key IDs", good, '{"kids":[],"type":"temporary"}', NOW],
  ]
  for (const [label, token, text, now] of cases) { const r = serveLicense(token, text, now); out.push(`refused ${label}: ${r.status} ${r.body}`) }
  return out
}

// --- the numbers the lesson quotes ----------------------------------------------------------------------------------------
/** What saiz, saio and senc add to one segment's traf for n samples with 8-byte IVs and no subsamples: saiz 17 + n, saio 20, senc 16 + 8n. */
export const addedBytes = (n: number) => 17 + n + 20 + 16 + IV_SIZE * n
export const mdatOffset = (clearMoofSize: number, n: number) => clearMoofSize + addedBytes(n) + 8

export function summary(scheme: Scheme): string[] {
  const p = protect(CLEAR, scheme)
  const d = readProtection(p.init)
  const out = [`scheme ${d.scheme}, format ${d.format}, key ID ${d.kid}`, `init ${CLEAR.init.length} -> ${p.init.length} bytes, pssh systems ${d.pssh.map((x) => x.systemId.slice(0, 8)).join(", ")}`]
  p.segments.forEach((s, i) => {
    const c = readClear(CLEAR.init, CLEAR.segments[i])
    out.push(`segment ${i + 1}: ${c.samples.length} samples, ${CLEAR.segments[i].length} -> ${s.length} bytes`)
  })
  return out
}
