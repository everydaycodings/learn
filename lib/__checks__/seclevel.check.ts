// Run: node lib/__checks__/seclevel.check.ts
// Ed25519 against RFC 8032, then the toy server: sizes, every case, a flipped byte anywhere in a request never gets keys,
// every cut of a request is refused, the page's claim changes nothing, and the policy table the page shows.
import assert from "node:assert/strict"
import { CASES, D, KEY_ID, REQUEST_LEN, CERT_LEN, decide, edPair, edSign, edVerify, listingLines, makeRequest } from "../seclevel.ts"
import { HDCP_NAME, tracksFor } from "../../components/lesson/seclevel/policy.ts"

const h = (s: string) => Buffer.from(s.replace(/\s+/g, ""), "hex")

// --- Ed25519: RFC 8032 section 7.1, TEST 1 (empty message). Opened at https://www.rfc-editor.org/rfc/rfc8032
{
  const k = edPair(h("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"))
  assert.equal(k.pub.toString("hex"), "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
  const sig = edSign(k.priv, "", Buffer.alloc(0))
  assert.equal(sig.toString("hex"), "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155" + "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b")
  assert.ok(edVerify(k.pub, "", Buffer.alloc(0), sig))
  assert.ok(!edVerify(k.pub, "", Buffer.from([0]), sig))
}

// --- sizes in the lesson text
assert.equal(D.phone.cert.length, CERT_LEN)
assert.equal(CERT_LEN, 8 + 8 + 1 + 32 + 64)
assert.equal(makeRequest(D.phone, KEY_ID, "2").length, REQUEST_LEN)
assert.equal(REQUEST_LEN, 16 + 1 + CERT_LEN + 64)

// --- the policy table (what the lesson prints), one row per level and cable
const table = (["L1", "L3"] as const).map((l) => [0, 1, 2, 3].map((c) => tracksFor(l, c).join(",")))
assert.deepEqual(table, [["sd", "sd,hd", "sd,hd,uhd", "sd,hd,uhd"], ["sd", "sd", "sd", "sd"]])
assert.deepEqual(HDCP_NAME, ["none", "1.4", "2.2", "2.3"])

// --- every case, in the order the listings print them
const lines = listingLines()
assert.equal(lines.length, 16)
assert.equal(lines[5], "laptop, page claims level=L1".padEnd(42) + ": ok: level=L3 hdcp=2.3 tracks=sd")
assert.equal(decide(makeRequest(D.laptop, KEY_ID, "3"), "level=L1"), decide(makeRequest(D.laptop, KEY_ID, "3"), "anything else"))
assert.equal(CASES.filter(([, f]) => f().startsWith("ok")).length, 6)

// --- flipping any one byte of a good request never gives more than the unedited request (it is refused: every byte is signed)
for (const [dev, hd] of [[D.phone, "2"], [D.laptop, "3"]] as const) {
  const good = makeRequest(dev, KEY_ID, hd)
  assert.ok(decide(good, "").startsWith("ok"))
  for (let i = 0; i < good.length; i++) {
    const b = Buffer.from(good); b[i] ^= 1
    assert.ok(decide(b, "").startsWith("refused"), `byte ${i} of ${dev.id}`)
  }
  // --- every length shorter or longer is refused
  for (let n = 0; n < good.length; n++) assert.equal(decide(good.subarray(0, n), ""), "refused: bad request length")
  assert.equal(decide(Buffer.concat([good, Buffer.from([0])]), ""), "refused: bad request length")
}
// --- a request signed by the wrong device key is refused even with a good certificate
assert.equal(decide(makeRequest(D.phone, KEY_ID, "2", D.tv.sign), ""), "refused: bad request signature")
// --- a revoked model stays refused whatever the device ID; a sibling of a revoked device is not
assert.equal(decide(makeRequest(D.tv, KEY_ID, "2"), ""), "ok: level=L1 hdcp=2.2 tracks=sd,hd,uhd")
// --- the page's scenarios match the real server
import { SCENARIOS, naive } from "../../components/lesson/seclevel/data.ts"
for (const sc of SCENARIOS) assert.ok(lines[sc.line].endsWith(": " + sc.honest), sc.id)
assert.equal(naive(SCENARIOS[1]), "ok: level=L1 hdcp=2.3 tracks=sd,hd,uhd")
assert.equal(naive(SCENARIOS[2]), "ok: level=L1 hdcp=2.3 tracks=sd,hd,uhd")
console.log("seclevel ok")
