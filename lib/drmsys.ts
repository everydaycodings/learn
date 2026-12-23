// Init data for the three big DRM systems, and the packaging choices that let one service serve all of them. Every number and line in the
// "Widevine, PlayReady and FairPlay" lesson comes from here. A toy: it builds and reads the public wrappers only. License formats, the CDM
// and Apple's SPC and CKC messages are not public and are not here.
// Sources: Microsoft "PlayReady Header Specification" (PlayReady Object, PRH 4.x, KID in GUID little-endian order); W3C "ISO Common
// Encryption EME Initialization Data Format" (the common pssh); Google's WidevinePsshData .proto (field numbers, via Shaka Packager's copy);
// DASH-IF CPIX 2.3 and its XML schema; AWS MediaPackage SPEKE v2 guide (HLS key lines per system). See drmsys.check.ts.
import { COMMON_SYSTEM_ID, KID, KEY, buildPssh, fromHex, parsePssh, toHex, type Bytes } from "./cencbox.ts"
import { LADDER, SEG_SECONDS } from "./manifest.ts"

export { KID, KEY, toHex, fromHex, parsePssh, type Bytes }

export const WIDEVINE_ID = "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"
export const PLAYREADY_ID = "9a04f079-9840-4286-ab92-e65be0885f95"
export const FAIRPLAY_ID = "94ce86fb-07ff-4f43-adb8-93d2fa968ca2" // as listed by the AWS SPEKE v2 guide; FairPlay itself needs no pssh
export { COMMON_SYSTEM_ID }
export const PRH_NAMESPACE = "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader"
export const LICENSE_URL = "https://license.example.com/playready"
export const CONTENT_ID = "lighthouse"

// --- small helpers -----------------------------------------------------------------------------------------------------
export const uuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

export function checkKid(kid: string): string {
  if (!/^[0-9a-f]{32}$/.test(kid)) throw new Error("key ID must be 32 lowercase hex digits")
  return kid
}

export const base64 = (b: Bytes): string => btoa(String.fromCharCode(...b))
export function unbase64(s: string): Bytes {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) throw new Error("not valid base64")
  return Array.from(atob(s), (c) => c.charCodeAt(0))
}

/** The key ID as a GUID: the first three fields (4, 2 and 2 bytes) are written little-endian, the last 8 bytes are not. */
export function guidSwap(hex: string): string {
  const b = fromHex(checkKid(hex))
  return toHex([b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6], ...b.slice(8)])
}

// --- the common pssh (W3C) ---------------------------------------------------------------------------------------------
export function commonPssh(kids: string[]): Bytes {
  if (kids.length === 0) throw new Error("the common pssh needs at least one key ID")
  return buildPssh({ version: 1, systemId: COMMON_SYSTEM_ID, kids: kids.map(checkKid), data: [] })
}

// --- Widevine: pssh version 0, data is a WidevinePsshData protobuf ---------------------------------------------------------
export const FOURCC = { cenc: 0x63656e63, cbc1: 0x63626331, cens: 0x63656e73, cbcs: 0x63626373 } as const
export type Scheme = "cenc" | "cbcs"
const varint = (n: number): Bytes => { const o: Bytes = []; while (n > 127) { o.push((n % 128) | 128); n = Math.floor(n / 128) } o.push(n); return o }
const lenField = (tag: number, b: Bytes): Bytes => { if (b.length > 127) throw new Error("field longer than 127 bytes: this toy writes one-byte lengths"); return [tag, b.length, ...b] }
export type WidevineData = { kids: string[]; provider?: string; contentId?: string; scheme?: keyof typeof FOURCC }

/** Fields in number order: key_id = 2 (repeated bytes), provider = 3 (string), content_id = 4 (bytes), protection_scheme = 9 (varint holding the four letters). */
export function widevineData(d: WidevineData): Bytes {
  const out: Bytes = d.kids.flatMap((k) => lenField(0x12, fromHex(checkKid(k))))
  if (d.provider !== undefined) out.push(...lenField(0x1a, Array.from(d.provider, (c) => c.charCodeAt(0))))
  if (d.contentId !== undefined) out.push(...lenField(0x22, Array.from(d.contentId, (c) => c.charCodeAt(0))))
  if (d.scheme !== undefined) out.push(0x48, ...varint(FOURCC[d.scheme]))
  return out
}

export function parseWidevineData(b: Bytes): WidevineData {
  const d: WidevineData = { kids: [] }
  let o = 0
  const read = (): number => { let v = 0, m = 1; for (let i = 0; ; i++) { if (o >= b.length || i > 4) throw new Error("protobuf varint is cut short or too long"); const x = b[o++]; v += (x & 127) * m; m *= 128; if (x < 128) return v } }
  while (o < b.length) {
    const tag = read(), field = Math.floor(tag / 8), wire = tag % 8
    if (wire === 0) { const v = read(); if (field === 9) { const s = (Object.keys(FOURCC) as (keyof typeof FOURCC)[]).find((k) => FOURCC[k] === v); if (!s) throw new Error(`protection scheme ${v} is not one of the four known`); d.scheme = s } }
    else if (wire === 2) {
      const n = read()
      if (o + n > b.length) throw new Error(`field ${field} says ${n} bytes but ${b.length - o} are left`)
      const v = b.slice(o, o + n); o += n
      if (field === 2) { if (n !== 16) throw new Error(`key_id must be 16 bytes, found ${n}`); d.kids.push(toHex(v)) }
      else if (field === 3) d.provider = String.fromCharCode(...v)
      else if (field === 4) d.contentId = String.fromCharCode(...v)
    } else throw new Error(`wire type ${wire} is not handled by this toy`)
  }
  return d
}

export const widevinePssh = (d: WidevineData): Bytes => buildPssh({ version: 0, systemId: WIDEVINE_ID, kids: [], data: widevineData(d) })

// --- PlayReady: PlayReady Header (XML), PlayReady Object, pssh version 0 -----------------------------------------------------------
/** The KID as PlayReady writes it in the header: base64 of the GUID bytes, little-endian first three fields. */
export const playreadyKidValue = (kid: string): string => base64(fromHex(guidSwap(kid)))
export type Algid = "AESCBC" | "AESCTR"

/** PRH 4.3.0.0 takes AESCBC (cbcs) or AESCTR; 4.2.0.0 takes AESCTR only, and is what PlayReady 3 clients can read. Attributes in alphabetical order, explicit closing tags, no XML declaration. */
export function playreadyHeader(kid: string, algid: Algid, laUrl: string = LICENSE_URL, version: "4.3.0.0" | "4.2.0.0" = "4.3.0.0"): string {
  if (!/^https:\/\/[^<>&"\s]+$/.test(laUrl)) throw new Error("license URL must be an absolute https URL without < > & or quotes")
  if (version === "4.2.0.0" && algid !== "AESCTR") throw new Error("header 4.2.0.0 can only say AESCTR")
  return `<WRMHEADER xmlns="${PRH_NAMESPACE}" version="${version}"><DATA><PROTECTINFO><KIDS><KID ALGID="${algid}" VALUE="${playreadyKidValue(kid)}"></KID></KIDS></PROTECTINFO><LA_URL>${laUrl}</LA_URL></DATA></WRMHEADER>`
}

const utf16le = (s: string): Bytes => Array.from(s, (c) => { const n = c.charCodeAt(0); if (n > 127) throw new Error("toy: ASCII text only"); return [n, 0] }).flat()
const u16le = (n: number): Bytes => [n & 255, (n >>> 8) & 255]
const u32le = (n: number): Bytes => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]
const rd16 = (b: Bytes, o: number) => b[o] | (b[o + 1] << 8)
const rd32 = (b: Bytes, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0

/** PlayReady Object: length (4, little-endian), record count (2), then records of type (2), length (2), value. One record, type 1, holds the header in UTF-16. */
export function playreadyObject(xml: string): Bytes {
  const value = utf16le(xml)
  if (value.length > 65535) throw new Error("record longer than 65535 bytes")
  const total = 4 + 2 + 2 + 2 + value.length
  if (total > 15 * 1024) throw new Error("PlayReady Object longer than 15 KB")
  return [...u32le(total), ...u16le(1), ...u16le(1), ...u16le(value.length), ...value]
}

export function parsePlayreadyObject(b: Bytes): string {
  if (b.length < 6) throw new Error("PlayReady Object is shorter than 6 bytes")
  const total = rd32(b, 0)
  if (total !== b.length) throw new Error(`length field says ${total} but there are ${b.length} bytes`)
  const count = rd16(b, 4)
  if (count === 0) throw new Error("record count is 0")
  let o = 6, xml: string | null = null
  for (let i = 0; i < count; i++) {
    if (o + 4 > b.length) throw new Error(`record ${i} is cut short`)
    const type = rd16(b, o), n = rd16(b, o + 2); o += 4
    if (o + n > b.length) throw new Error(`record ${i} says ${n} bytes but ${b.length - o} are left`)
    if (type === 1 && xml === null) {
      if (n % 2 !== 0) throw new Error("header text has an odd number of bytes: UTF-16 needs pairs")
      xml = ""
      for (let k = 0; k < n; k += 2) { if (b[o + k + 1] !== 0 || b[o + k] > 127) throw new Error("toy: ASCII text only"); xml += String.fromCharCode(b[o + k]) }
    }
    o += n
  }
  if (o !== b.length) throw new Error(`${b.length - o} bytes follow the last record`)
  if (xml === null) throw new Error("no PlayReady Header record (type 1)")
  return xml
}

/** Key IDs in the header, back in the usual order. Reads 4.1 and later (the VALUE attribute) and 4.0 (text of a KID element). A naive text search, not an XML parser. */
export function playreadyKids(xml: string): string[] {
  if (!/^<WRMHEADER\b/.test(xml)) throw new Error("not a PlayReady Header")
  const found = [...xml.matchAll(/<KID\b[^>]*?\bVALUE="([^"]*)"/g)].map((m) => m[1])
  if (found.length === 0) for (const m of xml.matchAll(/<KID>([^<]*)<\/KID>/g)) found.push(m[1])
  if (found.length === 0) throw new Error("no KID in the header")
  return found.map((v) => { const b = unbase64(v); if (b.length !== 16) throw new Error(`KID is ${b.length} bytes, not 16`); return guidSwap(toHex(b)) })
}

export const playreadyPssh = (xml: string): Bytes => buildPssh({ version: 0, systemId: PLAYREADY_ID, kids: [], data: playreadyObject(xml) })

/** The PlayReady pssh back to its key IDs, the way a player would. */
export function readPlayreadyPssh(box: Bytes): string[] {
  const p = parsePssh(box)
  if (p.systemId !== PLAYREADY_ID) throw new Error("not a PlayReady pssh")
  return playreadyKids(parsePlayreadyObject(p.data))
}

// --- what each system puts in the playlists ----------------------------------------------------------------------------------------------
export const fairplayKeyLine = (kid: string) => `#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://${checkKid(kid)}",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"`
export const widevineKeyLine = (box: Bytes) => `#EXT-X-KEY:METHOD=SAMPLE-AES,URI="data:text/plain;base64,${base64(box)}",KEYFORMAT="urn:uuid:${WIDEVINE_ID}",KEYFORMATVERSIONS="1"`
export const playreadyKeyLine = (pro: Bytes) => `#EXT-X-KEY:METHOD=SAMPLE-AES,KEYFORMAT="com.microsoft.playready",KEYFORMATVERSIONS="1",URI="data:text/plain;charset=UTF-16;base64,${base64(pro)}"`
export const dashProtection = (systemId: string, box: Bytes, pro?: Bytes) =>
  `<ContentProtection schemeIdUri="urn:uuid:${systemId}"><cenc:pssh>${base64(box)}</cenc:pssh>${pro ? `<mspr:pro>${base64(pro)}</mspr:pro>` : ""}</ContentProtection>`

/** Everything the packager writes for Lighthouse's one cbcs set. */
export function lighthouseInit(kid = KID) {
  const wvBox = widevinePssh({ kids: [kid], contentId: CONTENT_ID, scheme: "cbcs" })
  const prh = playreadyHeader(kid, "AESCBC")
  const prBox = playreadyPssh(prh)
  return { common: commonPssh([kid]), widevine: wvBox, playready: prBox, prh, pro: playreadyObject(prh), fairplayLine: fairplayKeyLine(kid) }
}

// --- CPIX (DASH-IF Content Protection Information Exchange 2.3) ------------------------------------------------------------------------------
const NS = `xmlns:cpix="urn:dashif:org:cpix" xmlns:pskc="urn:ietf:params:xml:ns:keyprov:pskc"`
const ascii = (s: string): Bytes => Array.from(s, (c) => c.charCodeAt(0))
export type CpixMode = "request" | "response" | "test"

/** A request lists key IDs and the systems wanted. A response adds the signalling. Only a "test" document carries the key, in the clear. */
export function cpix(mode: CpixMode, kid = KID, scheme: Scheme = "cbcs", key = KEY): string {
  const id = uuid(checkKid(kid))
  const init = lighthouseInit(kid)
  const contentId = mode === "test" ? `${CONTENT_ID}-test` : CONTENT_ID
  const lines: string[] = ["<?xml version=\"1.0\" encoding=\"UTF-8\"?>"]
  if (mode === "test") lines.push("<!-- TEST DOCUMENT: the key below is made up for this course. A real key is never sent in the clear. -->")
  lines.push(`<cpix:CPIX ${NS} contentId="${contentId}" version="2.3">`)
  lines.push("  <cpix:ContentKeyList>")
  if (mode === "test") lines.push(`    <cpix:ContentKey kid="${id}" commonEncryptionScheme="${scheme}">`, "      <cpix:Data>", `        <pskc:Secret><pskc:PlainValue>${base64(fromHex(key))}</pskc:PlainValue></pskc:Secret>`, "      </cpix:Data>", "    </cpix:ContentKey>")
  else lines.push(`    <cpix:ContentKey kid="${id}" commonEncryptionScheme="${scheme}"/>`)
  lines.push("  </cpix:ContentKeyList>", "  <cpix:DRMSystemList>")
  const sys = (systemId: string, name: string, inner: string[]) => {
    if (inner.length === 0) lines.push(`    <cpix:DRMSystem kid="${id}" systemId="${systemId}" name="${name}"/>`)
    else lines.push(`    <cpix:DRMSystem kid="${id}" systemId="${systemId}" name="${name}">`, ...inner.map((l) => "      " + l), "    </cpix:DRMSystem>")
  }
  const hls = (line: string, master: string) => [`<cpix:HLSSignalingData playlist="media">${base64(ascii(line))}</cpix:HLSSignalingData>`, `<cpix:HLSSignalingData playlist="master">${base64(ascii(master))}</cpix:HLSSignalingData>`]
  const asSession = (l: string) => l.replace("#EXT-X-KEY:", "#EXT-X-SESSION-KEY:")
  if (mode === "request") { sys(WIDEVINE_ID, "Widevine", []); sys(PLAYREADY_ID, "PlayReady", []); sys(FAIRPLAY_ID, "FairPlay", []) }
  else {
    const wvLine = widevineKeyLine(init.widevine), prLine = playreadyKeyLine(init.pro)
    sys(WIDEVINE_ID, "Widevine", [`<cpix:PSSH>${base64(init.widevine)}</cpix:PSSH>`, ...hls(wvLine, asSession(wvLine))])
    sys(PLAYREADY_ID, "PlayReady", [`<cpix:PSSH>${base64(init.playready)}</cpix:PSSH>`, ...hls(prLine, asSession(prLine))])
    sys(FAIRPLAY_ID, "FairPlay", hls(init.fairplayLine, asSession(init.fairplayLine)))
  }
  lines.push("  </cpix:DRMSystemList>", "</cpix:CPIX>")
  return lines.join("\n")
}

// --- packaging plans and devices -------------------------------------------------------------------------------------------------
export type System = "widevine" | "playready" | "fairplay"
export type Device = { id: string; name: string; systems: Partial<Record<System, Scheme[]>> }
export type Plan = { id: string; name: string; schemes: Scheme[]; systems: System[] }

export const SYSTEM_NAMES: Record<System, string> = { widevine: "Widevine", playready: "PlayReady", fairplay: "FairPlay" }

/** Four example clients. What each supports comes from the public pages named in the lesson; they are examples, not a compatibility table. */
export const DEVICES: Device[] = [
  { id: "alice-phone", name: "Alice's Android phone, Chrome", systems: { widevine: ["cenc", "cbcs"] } },
  { id: "alice-iphone", name: "Alice's iPhone, Safari", systems: { fairplay: ["cbcs"] } },
  { id: "alice-laptop", name: "Alice's laptop, Edge", systems: { widevine: ["cenc", "cbcs"] } },
  { id: "bob-tv", name: "Bob's older TV, PlayReady 3", systems: { playready: ["cenc"] } },
]

export const PLANS: Plan[] = [
  { id: "cbcs-wp", name: "cbcs, Widevine and PlayReady", schemes: ["cbcs"], systems: ["widevine", "playready"] },
  { id: "cbcs-all", name: "cbcs, all three systems", schemes: ["cbcs"], systems: ["widevine", "playready", "fairplay"] },
  { id: "cenc-all", name: "cenc, all three systems", schemes: ["cenc"], systems: ["widevine", "playready", "fairplay"] },
  { id: "both-all", name: "cbcs and cenc, all three systems", schemes: ["cbcs", "cenc"], systems: ["widevine", "playready", "fairplay"] },
]

export type Verdict = { ok: boolean; system?: System; scheme?: Scheme; why: string }

/** A device plays when the plan signals a system it has, in a scheme that system supports on it. */
export function plays(d: Device, p: Plan): Verdict {
  const has = p.systems.filter((s) => d.systems[s])
  if (has.length === 0) return { ok: false, why: `the plan signals ${p.systems.map((s) => SYSTEM_NAMES[s]).join(", ")}; this device has none of them` }
  for (const s of has) for (const sc of p.schemes) if (d.systems[s]!.includes(sc)) return { ok: true, system: s, scheme: sc, why: `${SYSTEM_NAMES[s]} with ${sc}` }
  const mine = has.map((s) => `${SYSTEM_NAMES[s]} only ${d.systems[s]!.join(" and ")}`).join(", ")
  return { ok: false, why: `has ${mine}, the plan encrypts with ${p.schemes.join(" and ")}` }
}

/** Bytes of one full set: every rung of the ladder and 128 kbit/s of audio, 48 seconds (8 segments of 6 s, as in the manifests lesson). */
export const SET_BYTES = (LADDER.reduce((s, r) => s + r.bandwidth, 0) + 128000) * 8 * SEG_SECONDS / 8
export const setMegabytes = (p: Plan): number => Math.round((SET_BYTES * p.schemes.length) / 1e5) / 10
