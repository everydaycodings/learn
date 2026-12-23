// Run: node lib/__checks__/drmsys.check.ts
// Where the reference values come from:
//  - Microsoft "PlayReady Header Specification" (learn.microsoft.com/en-us/playready/specifications/playready-header-specification), which gives
//      * a 4.3.0.0 example with KID VALUE "PV1LM/VEVk+kEOB8qqcWDg==" and "tuhDoKUN7EyxDPtMRNmhyA==" (the text says the GUID is written little-endian),
//      * a 4.0.0.0 example (KID "q5HgCTj40kGeNVhTH9Gexw==") and, under it, that header as a base64 PlayReady Object. Decoding it gives length 0x35c,
//        record count 1, record type 1, record length 0x352, then UTF-16LE text. The Object and Header here are rebuilt from the page and compared byte for byte.
//    The page prints no GUID in text form for those KIDs: the GUID text below comes from Python's uuid module (bytes_le), an independent implementation.
//  - W3C "ISO Common Encryption EME Initialization Data Format" (w3.org/TR/eme-initdata-cenc): the common pssh is version 1, system ID 1077efec-..., DataSize 0.
//  - Google's widevine_pssh_data.proto (copy in Shaka Packager, read via docs.rs pssh-box 0.2.4): key_id = 2, provider = 3, content_id = 4,
//    protection_scheme = 9 with cenc = 1667591779, cbc1 = 1667392305, cens = 1667591795, cbcs = 1667392371. No published byte-for-byte Widevine pssh was found:
//    the bytes below are written out by hand from those field numbers and the protobuf wire format (tag = field * 8 + wire type).
//  - DASH-IF CPIX 2.3 and its XML schema (github.com/Dash-Industry-Forum/CPIX XmlSchema/cpix.xsd): checked with xmllint when it was written (see the report); not run here.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import * as d from "../drmsys.ts"
import { parsePssh } from "../cencbox.ts"
import { MEDIA } from "../manifest.ts"

const throws = (f: () => unknown, re: RegExp) => assert.throws(f, (e: Error) => re.test(e.message), `expected an error matching ${re}`)
const b64 = (s: string) => Array.from(Buffer.from(s, "base64"))

// --- the PlayReady KID byte order, against Microsoft's examples and Python's uuid ---------------------------------------------------------------------
const MS_43 = ["PV1LM/VEVk+kEOB8qqcWDg==", "tuhDoKUN7EyxDPtMRNmhyA=="]
const MS_40 = "q5HgCTj40kGeNVhTH9Gexw=="
const py = (hex: string) => { const r = spawnSync("python3", ["-I", "-c", `import uuid,sys;print(uuid.UUID(bytes_le=bytes.fromhex(sys.argv[1])).hex)`, hex], { encoding: "utf8" }); return r.status === 0 ? r.stdout.trim() : null }
{
  const kid = d.guidSwap(d.toHex(b64(MS_43[0])))
  assert.equal(kid, "334b5d3d44f54f56a410e07caaa7160e") // 334b5d3d-44f5-4f56-a410-e07caaa7160e
  assert.equal(d.playreadyKidValue(kid), MS_43[0])
  assert.equal(d.playreadyKidValue(d.guidSwap(d.toHex(b64(MS_43[1])))), MS_43[1])
  assert.equal(d.playreadyKidValue(d.guidSwap(d.toHex(b64(MS_40)))), MS_40)
  for (const v of [...MS_43, MS_40, d.playreadyKidValue(d.KID)]) { const h = d.toHex(b64(v)); const p = py(h); if (p) assert.equal(d.guidSwap(h), p, "matches Python uuid.bytes_le") }
  // not swapping gives a different, wrong key ID
  assert.notEqual(d.toHex(b64(MS_43[0])), kid)
  assert.equal(d.guidSwap(d.guidSwap(d.KID)), d.KID)
  assert.equal(d.guidSwap(d.KID), "ac5c747c1c57d7f74128e25c83c9a84e")
  assert.equal(d.playreadyKidValue(d.KID), "rFx0fBxX1/dBKOJcg8moTg==")
  const a = d.fromHex(d.KID), s = d.fromHex(d.guidSwap(d.KID))
  assert.equal(a.filter((x, i) => x !== s[i]).length, 8) // bytes that move: 4 + 2 + 2, none of which is a palindrome here
  for (const bad of ["", "7c745cac", "7c745cac571cf7d74128e25c83c9a84", "7C745CAC571CF7D74128E25C83C9A84E", "zz745cac571cf7d74128e25c83c9a84e"]) throws(() => d.guidSwap(bad), /32 lowercase hex/)
}

// --- the PlayReady Object, against Microsoft's base64 Object --------------------------------------------------------------------------------------
const MS_PRO = "XAMAAAEAAQBSAzwAVwBSAE0ASABFAEEARABFAFIAIAB4AG0AbABuAHMAPQAiAGgAdAB0AHAAOgAvAC8AcwBjAGgAZQBtAGEAcwAuAG0AaQBjAHIAbwBzAG8AZgB0AC4AYwBvAG0ALwBEAFIATQAvADIAMAAwADcALwAwADMALwBQAGwAYQB5AFIAZQBhAGQAeQBIAGUAYQBkAGUAcgAiACAAdgBlAHIAcwBpAG8AbgA9ACIANAAuADAALgAwAC4AMAAiAD4APABEAEEAVABBAD4APABQAFIATwBUAEUAQwBUAEkATgBGAE8APgA8AEsARQBZAEwARQBOAD4AMQA2ADwALwBLAEUAWQBMAEUATgA+ADwAQQBMAEcASQBEAD4AQQBFAFMAQwBUAFIAPAAvAEEATABHAEkARAA+ADwALwBQAFIATwBUAEUAQwBUAEkATgBGAE8APgA8AEsASQBEAD4AcQA1AEgAZwBDAFQAagA0ADAAawBHAGUATgBWAGgAVABIADkARwBlAHgAdwA9AD0APAAvAEsASQBEAD4APABDAEgARQBDAEsAUwBVAE0APgB3ACsATwBaAFYAcgA4AHYAegByAFEAPQA8AC8AQwBIAEUAQwBLAFMAVQBNAD4APABMAEEAXwBVAFIATAA+AGgAdAB0AHAAcwA6AC8ALwBwAHIAbwBmAGYAaQBjAGkAYQBsAHMAaQB0AGUALgBrAGUAeQBkAGUAbABpAHYAZQByAHkALgBtAGUAZABpAGEAcwBlAHIAdgBpAGMAZQBzAC4AdwBpAG4AZABvAHcAcwAuAG4AZQB0AC8AUABsAGEAeQBSAGUAYQBkAHkALwA8AC8ATABBAF8AVQBSAEwAPgA8AEMAVQBTAFQATwBNAEEAVABUAFIASQBCAFUAVABFAFMAPgA8AEkASQBTAF8ARABSAE0AXwBWAEUAUgBTAEkATwBOAD4AOAAuADAALgAxADcAMAA1AC4AMQA5ADwALwBJAEkAUwBfAEQAUgBNAF8AVgBFAFIAUwBJAE8ATgA+ADwALwBDAFUAUwBUAE8ATQBBAFQAVABSAEkAQgBVAFQARQBTAD4APAAvAEQAQQBUAEEAPgA8AC8AVwBSAE0ASABFAEEARABFAFIAPgA="
{
  const pro = b64(MS_PRO)
  assert.deepEqual(pro.slice(0, 10), [0x5c, 3, 0, 0, 1, 0, 1, 0, 0x52, 3]) // length 860, one record, type 1, 850 bytes
  assert.equal(pro.length, 860)
  const xml = d.parsePlayreadyObject(pro)
  assert.ok(xml.startsWith('<WRMHEADER xmlns="http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader" version="4.0.0.0">'))
  assert.deepEqual(d.playreadyObject(xml), pro) // rebuilt byte for byte
  assert.deepEqual(d.playreadyKids(xml), [d.guidSwap(d.toHex(b64(MS_40)))]) // 4.0: KID is the text of an element
  assert.equal(py(d.toHex(b64(MS_40))), "09e091abf83841d29e3558531fd19ec7")
  // the 4.3 examples: VALUE attributes, two keys
  const x43 = `<WRMHEADER xmlns="${d.PRH_NAMESPACE}" version="4.3.0.0"><DATA><PROTECTINFO><KIDS><KID ALGID="AESCBC" VALUE="${MS_43[0]}"></KID><KID ALGID="AESCBC" VALUE="${MS_43[1]}"></KID></KIDS></PROTECTINFO></DATA></WRMHEADER>`
  assert.deepEqual(d.playreadyKids(x43), MS_43.map((v) => d.guidSwap(d.toHex(b64(v)))))
}

// --- our own header, object and pssh ----------------------------------------------------------------------------------------------------------------
{
  const i = d.lighthouseInit()
  assert.equal(i.prh, `<WRMHEADER xmlns="http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader" version="4.3.0.0"><DATA><PROTECTINFO><KIDS><KID ALGID="AESCBC" VALUE="rFx0fBxX1/dBKOJcg8moTg=="></KID></KIDS></PROTECTINFO><LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>`)
  assert.equal(i.pro.length, 4 + 2 + 4 + 2 * i.prh.length)
  assert.deepEqual(d.parsePlayreadyObject(i.pro), i.prh)
  assert.deepEqual(d.readPlayreadyPssh(i.playready), [d.KID])
  const p = parsePssh(i.playready)
  assert.equal(p.version, 0); assert.equal(p.systemId, d.PLAYREADY_ID); assert.deepEqual(p.data, i.pro)
  // attributes in alphabetical order (the spec asks for it): ALGID before VALUE
  assert.ok(i.prh.indexOf("ALGID") < i.prh.indexOf("VALUE"))
  const old = d.playreadyHeader(d.KID, "AESCTR", d.LICENSE_URL, "4.2.0.0")
  assert.ok(old.includes('version="4.2.0.0"') && old.includes('ALGID="AESCTR"') && !old.includes("CHECKSUM"))
  throws(() => d.playreadyHeader(d.KID, "AESCBC", d.LICENSE_URL, "4.2.0.0"), /4\.2\.0\.0 can only say AESCTR/)
  for (const bad of ["http://x.example.com/", "ftp://x", "https://a.example.com/<x>", "https://a b", "", "https://a.example.com/?a=1&b=2"]) throws(() => d.playreadyHeader(d.KID, "AESCBC", bad), /absolute https URL/)
  // malformed objects
  throws(() => d.parsePlayreadyObject([1, 2]), /shorter than 6/)
  throws(() => d.parsePlayreadyObject(i.pro.slice(0, -1)), /length field says/)
  throws(() => d.parsePlayreadyObject([...i.pro, 0]), /length field says/)
  const bad = (f: (b: number[]) => void) => { const b = [...i.pro]; f(b); return b }
  throws(() => d.parsePlayreadyObject(bad((b) => { b[4] = 0; b[5] = 0 })), /count is 0/)
  throws(() => d.parsePlayreadyObject(bad((b) => { b[8] = 255; b[9] = 255 })), /says 65535 bytes/)
  throws(() => d.parsePlayreadyObject(bad((b) => { b[6] = 2 })), /no PlayReady Header record/)
  throws(() => d.parsePlayreadyObject(bad((b) => { b[8] = (b[8] - 1) & 255 })), /odd number|bytes follow/)
  throws(() => d.parsePlayreadyObject(bad((b) => { b[10] = 0xc3; b[11] = 0 })), /ASCII/)
  throws(() => d.parsePlayreadyObject(bad((b) => { b[4] = 2 })), /cut short|says/)
  throws(() => d.playreadyObject("a".repeat(8000)), /15 KB/)
  throws(() => d.playreadyObject("é"), /ASCII/)
  throws(() => d.playreadyKids("<x/>"), /not a PlayReady Header/)
  throws(() => d.playreadyKids('<WRMHEADER version="4.3.0.0"><DATA></DATA></WRMHEADER>'), /no KID/)
  throws(() => d.playreadyKids('<WRMHEADER><KID VALUE="AAAA"></KID></WRMHEADER>'), /3 bytes, not 16/)
  throws(() => d.playreadyKids('<WRMHEADER><KID VALUE="%%%%"></KID></WRMHEADER>'), /not valid base64/)
  throws(() => d.readPlayreadyPssh(i.widevine), /not a PlayReady pssh/)
}

// --- the common pssh ---------------------------------------------------------------------------------------------------------------------------------
{
  const c = d.commonPssh([d.KID])
  assert.equal(d.toHex(c), "0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000")
  const p = parsePssh(c)
  assert.equal(p.version, 1); assert.equal(p.systemId, "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b"); assert.deepEqual(p.kids, [d.KID]); assert.equal(p.data.length, 0)
  assert.equal(d.commonPssh([d.KID, "00".repeat(16)]).length, 52 + 16)
  throws(() => d.commonPssh([]), /at least one/)
  throws(() => d.commonPssh(["abc"]), /32 lowercase hex/)
}

// --- Widevine pssh data ------------------------------------------------------------------------------------------------------------------------------
{
  assert.deepEqual(d.FOURCC, { cenc: 1667591779, cbc1: 1667392305, cens: 1667591795, cbcs: 1667392371 }) // from the .proto
  assert.equal(d.FOURCC.cbcs, 0x63626373); assert.equal(Buffer.from("cbcs").readUInt32BE(0), d.FOURCC.cbcs)
  const data = d.widevineData({ kids: [d.KID], contentId: "lighthouse", scheme: "cbcs" })
  // by hand: 0x12 = field 2, wire type 2; 0x22 = field 4, wire type 2; 0x48 = field 9, wire type 0; 1667392371 as a varint is f3 c6 89 9b 06
  assert.equal(d.toHex(data), "1210" + d.KID + "220a" + Buffer.from("lighthouse").toString("hex") + "48f3c6899b06")
  assert.equal(data.length, 18 + 12 + 6)
  const box = d.widevinePssh({ kids: [d.KID], contentId: "lighthouse", scheme: "cbcs" })
  const p = parsePssh(box)
  assert.equal(p.version, 0); assert.equal(p.systemId, d.WIDEVINE_ID); assert.deepEqual(p.kids, [])
  assert.deepEqual(d.parseWidevineData(p.data), { kids: [d.KID], contentId: "lighthouse", scheme: "cbcs" })
  assert.deepEqual(d.parseWidevineData(d.widevineData({ kids: [d.KID, "11".repeat(16)], provider: "example" })), { kids: [d.KID, "11".repeat(16)], provider: "example" })
  assert.deepEqual(d.parseWidevineData([]), { kids: [] })
  // unknown varint field 15 is skipped
  assert.deepEqual(d.parseWidevineData([...d.widevineData({ kids: [d.KID] }), 0x78, 1]), { kids: [d.KID] })
  throws(() => d.parseWidevineData(data.slice(0, 10)), /says 16 bytes but 8 are left/)
  throws(() => d.parseWidevineData([0x12, 15, ...Array(15).fill(1)]), /key_id must be 16 bytes, found 15/)
  throws(() => d.parseWidevineData([0x48]), /cut short/)
  throws(() => d.parseWidevineData([0x48, 5]), /not one of the four/)
  throws(() => d.parseWidevineData([0x4d, 1, 2, 3, 4]), /wire type 5/)
  throws(() => d.parseWidevineData([0x48, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f]), /too long/)
  throws(() => d.widevineData({ kids: [d.KID], provider: "x".repeat(200) }), /127 bytes/)
}

// --- the lines that go in playlists and manifests ----------------------------------------------------------------------------------------------------
{
  const i = d.lighthouseInit()
  assert.ok(MEDIA.includes(i.fairplayLine.slice("#EXT-X-KEY:".length)), "same FairPlay key line as the manifests lesson")
  assert.ok(d.widevineKeyLine(i.widevine).startsWith('#EXT-X-KEY:METHOD=SAMPLE-AES,URI="data:text/plain;base64,AAAARHBzc2g'))
  assert.ok(d.playreadyKeyLine(i.pro).includes('KEYFORMAT="com.microsoft.playready",KEYFORMATVERSIONS="1",URI="data:text/plain;charset=UTF-16;base64,KgIAAAEAAQAgAjwAVwBSAE0'))
  assert.deepEqual(b64(d.base64(i.pro)), i.pro)
  throws(() => d.unbase64("abc"), /not valid base64/)
  const dash = d.dashProtection(d.PLAYREADY_ID, i.playready, i.pro)
  assert.ok(dash.includes("<cenc:pssh>") && dash.includes("<mspr:pro>"))
  throws(() => d.fairplayKeyLine("nope"), /32 lowercase hex/)
}

// --- CPIX ---------------------------------------------------------------------------------------------------------------------------------------------------
{
  const uuidKid = "7c745cac-571c-f7d7-4128-e25c83c9a84e"
  const keyB64 = Buffer.from(d.KEY, "hex").toString("base64")
  const req = d.cpix("request"), res = d.cpix("response"), test = d.cpix("test")
  for (const x of [req, res, test]) { assert.ok(x.includes(`kid="${uuidKid}"`)); assert.ok(x.includes('commonEncryptionScheme="cbcs"')); assert.ok(x.includes('xmlns:cpix="urn:dashif:org:cpix"')); assert.ok(x.includes('version="2.3"')) }
  for (const x of [req, res]) { assert.ok(!x.includes("PlainValue")); assert.ok(!x.includes(keyB64)); assert.ok(!x.includes(d.KEY)) }
  assert.ok(test.includes(`<pskc:PlainValue>${keyB64}</pskc:PlainValue>`) && test.includes("TEST DOCUMENT") && test.includes('contentId="lighthouse-test"'))
  assert.equal(keyB64, "ii8qESyLK7MjUN8dxuk64Q==")
  assert.ok(!req.includes("PSSH") && !req.includes("HLSSignalingData"))
  // the PSSH and HLS lines inside the response decode to the boxes and lines built above
  const i = d.lighthouseInit()
  const pssh = [...res.matchAll(/<cpix:PSSH>([^<]*)<\/cpix:PSSH>/g)].map((m) => b64(m[1]))
  assert.deepEqual(pssh, [i.widevine, i.playready])
  const hls = [...res.matchAll(/playlist="(\w+)">([^<]*)</g)].map((m) => [m[1], Buffer.from(m[2], "base64").toString()])
  assert.equal(hls.length, 6)
  assert.deepEqual(hls[0], ["media", d.widevineKeyLine(i.widevine)])
  assert.deepEqual(hls[1], ["master", d.widevineKeyLine(i.widevine).replace("#EXT-X-KEY:", "#EXT-X-SESSION-KEY:")])
  assert.deepEqual(hls[4], ["media", i.fairplayLine])
  throws(() => d.cpix("request", "xyz"), /32 lowercase hex/)
}

// --- packaging plans and devices ------------------------------------------------------------------------------------------------------------------------
{
  const grid = d.PLANS.map((p) => d.DEVICES.map((x) => d.plays(x, p).ok))
  assert.deepEqual(grid, [[true, false, true, false], [true, true, true, false], [true, false, true, true], [true, true, true, true]])
  assert.match(d.plays(d.DEVICES[3], d.PLANS[1]).why, /has PlayReady only cenc, the plan encrypts with cbcs/)
  assert.match(d.plays(d.DEVICES[1], d.PLANS[0]).why, /has none of them/)
  assert.equal(d.plays(d.DEVICES[0], d.PLANS[3]).why, "Widevine with cbcs")
  assert.equal(d.plays(d.DEVICES[3], d.PLANS[3]).why, "PlayReady with cenc")
  assert.deepEqual(d.PLANS.map(d.setMegabytes), [54.8, 54.8, 54.8, 109.5])
  assert.equal(d.SET_BYTES, 54768000) // (400 + 800 + 2800 + 5000 + 128) kbit/s for 48 s
}
console.log("drmsys: ok")
