// Run: node lib/__checks__/emeapi.check.ts
// Where the reference values come from:
//  - base64url: RFC 4648 section 5 (alphabet with - and _) and the section 10 test vectors, with the "=" padding dropped as RFC 7515
//    appendix C and EME 9.1.7 require. Node's own "base64url" encoding is a second, independent implementation.
//  - Clear Key request and license: W3C Encrypted Media Extensions (Working Draft 26 November 2026; same section numbers in the
//    Recommendation of 18 September 2017), 9.1.3.1 example 1 (request), 9.1.4.1 example 2 (license); JWK members from RFC 7517
//    section 4.1 (kty), 4.5 (kid), 5 (keys) and RFC 7518 section 6.1 and 6.4 (oct, k).
//  - keyids initialization data: W3C Group Note "keyids" Initialization Data Format, section 2 example.
//  - Session rules: EME 6.2 (generateRequest, update, close, remove steps) and 5.1/6.3 for the statuses; requestMediaKeySystemAccess 3.2.2.2.
//  - The demo clip: components/lesson/emeapi/clip/clip-data.ts. Its tenc key ID and pssh are read back, and every sample is decrypted with
//    Node's aes-128-ctr and must start with the VP9 frame marker (the bits 10), which random bytes only do one time in four.
import assert from "node:assert/strict"
import { createDecipheriv } from "node:crypto"
import {
  KID_HEX, KEY_HEX, KID_B64, KEY_B64, KEYS, b64urlEncode, b64urlDecode, hexToBytes, bytesToHex, requestBody, parseRequest, makeLicense, readLicense,
  parseKeyIds, pickConfig, newSession, callSession, LAB_REQUESTS, ERROR_TEXT,
} from "../emeapi.ts"
import { CLIP_B64 } from "../../components/lesson/emeapi/clip/clip-data.ts"

const enc = (s: string) => Array.from(Buffer.from(s, "latin1"))

// RFC 4648 section 10, without padding
for (const [plain, out] of [["", ""], ["f", "Zg"], ["fo", "Zm8"], ["foo", "Zm9v"], ["foob", "Zm9vYg"], ["fooba", "Zm9vYmE"], ["foobar", "Zm9vYmFy"]]) {
  assert.equal(b64urlEncode(enc(plain)), out)
  assert.deepEqual(b64urlDecode(out), enc(plain))
}
// section 5: bytes fb ff give "+/8=" in base64 and "-_8" in base64url
assert.equal(b64urlEncode([0xfb, 0xff]), "-_8")
assert.deepEqual(b64urlDecode("-_8"), [0xfb, 0xff])
// independent implementation, many lengths
for (let n = 0; n < 40; n++) {
  const b = Array.from({ length: n }, (_, i) => (i * 37 + n * 11) & 255)
  assert.equal(b64urlEncode(b), Buffer.from(b).toString("base64url"))
  assert.deepEqual(b64urlDecode(b64urlEncode(b)), b)
}
// strictness: padding, standard alphabet, spaces, impossible length, non-zero spare bits
for (const bad of ["Zg==", "Zm9v=", "+/8", "Zm 9v", "Z", "Zh", "Zm9vY"]) assert.equal(b64urlDecode(bad), null, bad)
// the course's values
assert.equal(KID_B64, "fHRcrFcc99dBKOJcg8moTg")
assert.equal(KEY_B64, "ii8qESyLK7MjUN8dxuk64Q")
assert.equal(KID_B64.length, 22)
assert.equal(Buffer.from(KID_B64, "base64url").toString("hex"), KID_HEX)
assert.equal(Buffer.from(KEY_B64, "base64url").toString("hex"), KEY_HEX)

// 9.1.3.1 example 1: a request for two key IDs. Both decode to 16 bytes.
const ex1 = '{"kids":["LwVHf8JLtPrv2GUXFW2v_A","0DdtU9od-Bh5L3xbv0Xf_A"],"type":"temporary"}'
const p1 = parseRequest(ex1)
assert.ok(p1.ok && p1.kids.length === 2 && p1.type === "temporary")
assert.equal(p1.ok && p1.kids[0], "2f05477fc24bb4faefd86517156daffc")
assert.equal(b64urlEncode(hexToBytes("2f05477fc24bb4faefd86517156daffc")), "LwVHf8JLtPrv2GUXFW2v_A")
// 9.1.4.1 example 2: a license with one 16 byte key
const ex2 = '{"keys":[{"kty":"oct","k":"tQ0bJVWb6b0KPL6KtZIy_A","kid":"LwVHf8JLtPrv2GUXFW2v_A"}],"type":"temporary"}'
const r2 = readLicense(ex2)
assert.ok(r2.ok && r2.kids[0] === "2f05477fc24bb4faefd86517156daffc")
// 9.1.5.1 / "keyids" note section 2: the same two key IDs
assert.deepEqual(parseKeyIds('{"kids":["LwVHf8JLtPrv2GUXFW2v_A","0DdtU9od-Bh5L3xbv0Xf_A"]}'), ["2f05477fc24bb4faefd86517156daffc", "d0376d53da1df818792f7c5bbf45dffc"])
assert.equal(parseKeyIds('{"kids":["LwVHf8JLtPrv2GUXFW2v_A=="]}'), null)
assert.equal(parseKeyIds("nope"), null)

// our request and license, byte for byte
const req = requestBody([KID_HEX], "temporary")
assert.equal(req, `{"kids":["fHRcrFcc99dBKOJcg8moTg"],"type":"temporary"}`)
const lic = makeLicense(req)
assert.ok(lic.ok)
assert.equal(lic.ok && lic.body, `{"keys":[{"kty":"oct","k":"ii8qESyLK7MjUN8dxuk64Q","kid":"fHRcrFcc99dBKOJcg8moTg"}],"type":"temporary"}`)
assert.deepEqual(lic.ok && readLicense(lic.body), { ok: true, kids: [KID_HEX] })
assert.ok(makeLicense(requestBody([KID_HEX], "persistent-license")).ok)
// the license answers with the type that was asked
assert.match((makeLicense(requestBody([KID_HEX], "persistent-license")) as { body: string }).body, /"type":"persistent-license"\}$/)

// bad requests: every one is refused for the right reason
const reason = (t: string) => { const r = makeLicense(t, KEYS); return r.ok ? "ok" : r.error }
assert.equal(reason("{"), "bad-json")
assert.equal(reason(""), "bad-json")
assert.equal(reason("[]"), "bad-shape")
assert.equal(reason("null"), "bad-shape")
assert.equal(reason('{"type":"temporary"}'), "bad-shape")
assert.equal(reason('{"kids":[],"type":"temporary"}'), "bad-shape")
assert.equal(reason(`{"kids":[1],"type":"temporary"}`), "bad-shape")
assert.equal(reason(`{"kids":["${KID_B64}"]}`), "bad-shape")
assert.equal(reason(`{"kids":["${KID_B64}"],"type":"permanent"}`), "bad-type")
assert.equal(reason(`{"kids":["${KID_B64}"],"type":"Temporary"}`), "bad-type")
assert.equal(reason(`{"kids":["${KID_B64}=="],"type":"temporary"}`), "bad-kid")
assert.equal(reason(`{"kids":["${KID_HEX}"],"type":"temporary"}`), "bad-kid") // hex is not base64url: 32 chars decode to 24 bytes
assert.equal(reason(`{"kids":["Zm9v"],"type":"temporary"}`), "bad-kid") // 3 bytes
assert.equal(reason(`{"kids":["${KID_B64.replace(/.$/, "R")}"],"type":"temporary"}`), "bad-kid") // spare bits not zero
assert.equal(reason(requestBody(["00112233445566778899aabbccddeeff"], "temporary")), "unknown-kid")
assert.equal(reason(requestBody([KID_HEX, "00112233445566778899aabbccddeeff"], "temporary")), "unknown-kid")
for (const l of LAB_REQUESTS) assert.ok(Object.keys(ERROR_TEXT).length === 5 && l.text.length > 0)
// licenses the browser would refuse (9.1.2: at least one valid JWK of a valid length)
for (const bad of ["{", "{}", '{"keys":[]}', `{"keys":[{"kty":"RSA","k":"${KEY_B64}","kid":"${KID_B64}"}]}`, `{"keys":[{"kty":"oct","k":"Zm9v","kid":"${KID_B64}"}]}`, `{"keys":[{"kty":"oct","k":"${KEY_B64}=="}]}`, `{"keys":[{"kty":"oct","k":"${KEY_B64}","kid":"${KID_B64}=="}]}`, `{"keys":[{"kty":"oct","k":"${KEY_B64}","kid":""}]}`])
  assert.equal(readLicense(bad).ok, false, bad)

// Observed in Chromium 148 (Playwright, 2026-12-23): update() rejected a 15 byte k, a padded k or kid, kty RSA, empty keys and non-JSON with a
// TypeError, and accepted extra members, a "type" that differs from the session's, and a 24 byte kid. readLicense follows those.
assert.ok(readLicense(`{"keys":[{"kty":"oct","k":"${KEY_B64}","kid":"${b64urlEncode(hexToBytes(KID_HEX + "0011223344556677"))}","alg":"A128KW"}]}`).ok)

// requestMediaKeySystemAccess: the first satisfiable configuration wins (3.2.2.2)
const SUP_INIT = ["cenc", "keyids", "webm"]
const SUP_TYPES = ['video/mp4; codecs="vp09.00.10.08"', 'video/webm; codecs="vp9"']
const h264 = { contentType: 'video/mp4; codecs="avc1.64001f"' }
const vp9 = { contentType: 'video/mp4; codecs="vp09.00.10.08"' }
assert.equal(pickConfig([{ initDataTypes: ["cenc"], videoCapabilities: [h264] }, { initDataTypes: ["cenc"], videoCapabilities: [vp9] }], SUP_INIT, SUP_TYPES), 1)
assert.equal(pickConfig([{ initDataTypes: ["cenc"], videoCapabilities: [h264, vp9] }], SUP_INIT, SUP_TYPES), 0)
assert.equal(pickConfig([{ initDataTypes: ["sinf"], videoCapabilities: [vp9] }], SUP_INIT, SUP_TYPES), -1)
assert.equal(pickConfig([{ initDataTypes: ["cenc"] }], SUP_INIT, SUP_TYPES), -1) // 3.2.2.2: both capability lists empty is not supported
assert.equal(pickConfig([{ videoCapabilities: [vp9] }], SUP_INIT, SUP_TYPES), 0) // empty initDataTypes: no restriction
assert.equal(pickConfig([], SUP_INIT, SUP_TYPES), -1)

// session call order (6.2)
{
  let s = newSession()
  const go = (c: Parameters<typeof callSession>[1], l?: string) => { const r = callSession(s, c, l); s = r.state; return r.result }
  assert.equal(go("update", lic.ok ? lic.body : "").error, "InvalidStateError") // callable is false before generateRequest
  assert.equal(go("close").error, "InvalidStateError")
  assert.deepEqual(go("generateRequest").events, ["message: license-request"])
  assert.equal(go("generateRequest").error, "InvalidStateError") // uninitialized is already false
  assert.equal(go("update", "{}").ok, false) // not a license: rejected, no status change
  assert.deepEqual(s.statuses, {})
  assert.deepEqual(go("update", lic.ok ? lic.body : "").events, ["keystatuseschange"])
  assert.deepEqual(s.statuses, { [KID_HEX]: "usable" })
  assert.deepEqual(go("remove").events, ["keystatuseschange"])
  assert.deepEqual(s.statuses, {}) // temporary: remove empties the list
  assert.equal(go("close").ok, true)
  assert.equal(go("close").ok, true) // closing twice resolves
  assert.equal(go("update", lic.ok ? lic.body : "").error, "InvalidStateError")
  assert.equal(go("remove").error, "InvalidStateError")
  // persistent-license: remove marks released and sends license-release
  s = newSession("persistent-license")
  go("generateRequest"); go("update", lic.ok ? lic.body : "")
  assert.deepEqual(go("remove").events, ["keystatuseschange", "message: license-release"])
  assert.deepEqual(s.statuses, { [KID_HEX]: "released" })
}

// the demo clip
{
  const f = Buffer.from(CLIP_B64, "base64")
  assert.ok(f.length < 12000)
  const tenc = f.indexOf("tenc")
  assert.equal(f.subarray(tenc + 12, tenc + 28).toString("hex"), KID_HEX, "tenc key ID")
  const pssh = f.indexOf("pssh")
  assert.equal(f.subarray(pssh + 4, pssh + 8).toString("hex"), "01000000") // version 1
  assert.equal(f.subarray(pssh + 8, pssh + 24).toString("hex"), "1077efecc0b24d02ace33c1e52e2fb4b") // common system ID
  assert.equal(f.subarray(pssh + 28, pssh + 44).toString("hex"), KID_HEX)
  let o = 0, samples = 0
  while (o < f.length) {
    const size = f.readUInt32BE(o), type = f.toString("latin1", o + 4, o + 8)
    if (type === "moof") {
      const m = f.subarray(o, o + size)
      const trun = m.indexOf("trun") - 4
      const n = m.readUInt32BE(trun + 12), off = m.readInt32BE(trun + 16)
      const senc = m.indexOf("senc") - 4
      assert.equal(m.readUInt32BE(senc + 12), n, "senc count")
      let data = o + off, p = trun + 20
      const flags = m.readUInt32BE(trun + 8) & 0xffffff
      assert.equal(flags & 0x204, 0x204, "trun has first-sample flags and sample sizes") // sample size present, first sample flags present
      p += 4
      for (let i = 0; i < n; i++) {
        if (flags & 0x100) p += 4
        const sz = m.readUInt32BE(p); p += 4
        if (flags & 0x400) p += 4
        if (flags & 0x800) p += 4
        const iv = Buffer.concat([m.subarray(senc + 16 + i * 8, senc + 24 + i * 8), Buffer.alloc(8)])
        const d = createDecipheriv("aes-128-ctr", Buffer.from(KEY_HEX, "hex"), iv)
        const plain = Buffer.concat([d.update(f.subarray(data, data + sz)), d.final()])
        assert.equal(plain[0] >> 6, 2, `sample ${samples}: VP9 frame marker after decrypting`)
        data += sz; samples++
      }
    }
    o += size
  }
  assert.equal(samples, 20)
}
assert.equal(bytesToHex([1, 255]), "01ff")
console.log("emeapi: all checks passed")
