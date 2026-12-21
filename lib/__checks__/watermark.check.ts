// Checks lib/watermark.ts. Run: node lib/__checks__/watermark.check.ts
// Independent truth: SHA-256 of "abc" (FIPS 180-4 example); Ed25519 public key and signing through Node's crypto (RFC 8032 section 7.1, test 1 seed);
// the normal-curve tail against Python's math.erfc and the classic table values (1.645 -> 0.05, 1.96 -> 0.025, 3.09 -> 0.001);
// the MurmurHash3 finalizer value for 1 (0x514e28b7). The rest are properties that can be counted: brightness changes nothing, removal is exact, wrong keys follow the normal curve.
import assert from "node:assert/strict"
import { createHash, createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto"
import {
  ALPHA, KEY, LABEL_RECIPIENT, LABEL_SIGNATURE, MASTER, RECIPIENTS, SIGN_SEED, STRENGTH, addNoise, average, blank, blur, brighten, cut, detect, embed, halveAndBack, highPass, interleave, jpegGray,
  makeGray, manifestBytes, manifestText, mix32, normalTail, pattern, pictureHash, recipientKey, remove, roundTo, sign, threshold, thresholdFor, trace,
} from "../watermark.ts"
import { fromText, sha256, toHex } from "../sha256.ts"

const g = makeGray()
const f2 = (n: number) => n.toFixed(2)
assert.equal(g.px.length, 48 * 32)
assert.ok(g.px.every((v) => Number.isInteger(v) && v >= 0 && v <= 255))
assert.deepEqual([Math.min(...g.px), Math.max(...g.px)], [92, 200], "no clipping at strength up to 8, so the mark is exact")
assert.equal(makeGray().px.join(), g.px.join(), "deterministic")

// the pattern
assert.equal(mix32(0), 0)
assert.equal(mix32(1), 0x514e28b7, "MurmurHash3 fmix32(1)")
const p = pattern(KEY, 1536)
assert.ok(p.every((v) => v === 1 || v === -1))
assert.equal(p.join(), pattern(KEY, 1536).join())
const plus = p.filter((v) => v === 1).length
assert.ok(Math.abs(plus - 768) < 4 * Math.sqrt(1536 / 4), `balanced signs, got ${plus} of 1536`)
console.log("pattern +1 count", plus, "of 1536")
assert.equal(sign(KEY, 7), p[7])

// embed
const m = embed(g.px, KEY, STRENGTH)
assert.ok(m.every((v, i) => Math.abs(v - g.px[i]) === STRENGTH), "every value moves by exactly the strength")
assert.deepEqual(remove(m, KEY, STRENGTH), g.px, "knowing the key, removal is exact")
assert.deepEqual(embed([0, 255], KEY, 3).map((v) => v >= 0 && v <= 255), [true, true], "clamped")

// the normal tail
const known: [number, number][] = [[0, 0.5], [1, 0.15865525393145707], [1.6449, 0.04999521746834632], [1.96, 0.024997895148220435], [2, 0.02275013194817922], [2.5758, 0.005000423737778686], [3, 0.0013498980316300957], [3.0902, 0.0010001087832070725], [4.7534, 1.0001202950935669e-6], [5, 2.866515718791946e-7], [6, 9.865876450377012e-10]]
for (const [z, q] of known) assert.ok(Math.abs(normalTail(z) / q - 1) < 1e-9, `tail(${z}) ${normalTail(z)} vs ${q}`)
assert.ok(Math.abs(normalTail(-1) - (1 - 0.15865525393145707)) < 1e-12)
const T = threshold(ALPHA)
assert.equal(f2(T), "4.75")
assert.ok(Math.abs(normalTail(T) / ALPHA - 1) < 1e-9)
assert.equal(f2(thresholdFor(ALPHA, 8)), "5.16")
assert.equal(f2(thresholdFor(ALPHA, 25)), "5.37")
console.log("limit", T, "for 8:", thresholdFor(ALPHA, 8))

// detect: the numbers in the listings
const show = (px: number[], w = 48, h = 32, key = KEY, ox = 0, oy = 0) => f2(detect(px, w, h, key, ox, oy, 48).z)
assert.equal(show(g.px), "0.28")
assert.equal(show(m), "13.66")
assert.equal(show(m, 48, 32, KEY + 1), "0.40")
const d = detect(m, 48, 32, KEY)
assert.equal(d.m, 46 * 30)
assert.ok(Math.abs(d.score - STRENGTH) < 0.1, "the score estimates the strength")
assert.equal(highPass(m, 48, 32).length, d.m)
assert.deepEqual(highPass([5, 5, 5, 5, 5, 5, 5, 5, 5], 3, 3), [0], "flat picture: nothing left")
assert.deepEqual(highPass([0, 0, 0, 0, 8, 0, 0, 0, 0], 3, 3), [32], "one bright dot: 4 times 8")

// brightness changes nothing, exactly
const b = detect(brighten(m, 20), 48, 32, KEY)
assert.deepEqual([b.S, b.Q], [d.S, d.Q])
// the attacks, as the listing prints them
assert.equal(show(addNoise(m, 16)), "9.07")
assert.equal(show(roundTo(m, 16)), "13.09")
assert.equal(show(blank(m, 48, 24, 0, 48, 32)), "11.24")
assert.equal(show(blur({ ...g, px: m }).px), "0.24")
const c = cut({ ...g, px: m }, 3, 2, 40, 24)
assert.equal(show(c.px, 40, 24), "-0.27")
assert.equal(show(c.px, 40, 24, KEY, 3, 2), "9.43")
let best = { z: -99, ox: 0, oy: 0 }
for (let oy = 0; oy < 5; oy++) for (let ox = 0; ox < 5; ox++) { const z = detect(c.px, 40, 24, KEY, ox, oy, 48).z; if (z > best.z) best = { z, ox, oy } }
assert.deepEqual([f2(best.z), best.ox, best.oy], ["9.43", 3, 2])
// resize and JPEG (numbers quoted in the lesson)
const half = halveAndBack({ ...g, px: m })
console.log("half size and back", show(half.px))
assert.ok(detect(half.px, 48, 32, KEY).z < T, "a half-size copy loses a mark made of single pixels")
const jz = [90, 75, 50, 30].map((q) => detect(jpegGray({ ...g, px: m }, q).px, 48, 32, KEY).z)
console.log("jpeg 90 75 50 30:", jz.map(f2).join(" "))
assert.deepEqual(jz.map(f2), ["9.84", "5.32", "4.69", "3.32"])
// noise needed to hide it, and brightness with clipping is not a problem here
for (const amp of [24, 32, 40, 48]) console.log("noise", amp, show(addNoise(m, amp)))
assert.ok(detect(addNoise(m, 32), 48, 32, KEY).z > T && detect(addNoise(m, 40), 48, 32, KEY).z < T)

// false alarms follow the normal curve
const N = 20000
const wrong = Array.from({ length: N }, (_, k) => detect(m, 48, 32, 1000 + k * 7919).z)
for (const t of [1, 2, 3]) {
  const want = N * normalTail(t), got = wrong.filter((z) => z > t).length
  const sd = Math.sqrt(N * normalTail(t) * (1 - normalTail(t)))
  console.log(`wrong keys above z=${t}: ${got}, normal curve says ${want.toFixed(1)}`)
  assert.ok(Math.abs(got - want) < 4 * sd, `z>${t}: ${got} vs ${want}`)
}
assert.ok(wrong.every((z) => z < T), "none of 20000 wrong keys passes the 1 in a million limit")
assert.ok(Math.abs(wrong.reduce((a, z) => a + z, 0) / N) < 0.05 && Math.abs(Math.sqrt(wrong.reduce((a, z) => a + z * z, 0) / N) - 1) < 0.05, "mean 0, spread 1")
console.log("highest of", N, "wrong keys:", Math.max(...wrong).toFixed(2))

// recipients
const keys = Array.from({ length: RECIPIENTS }, (_, id) => recipientKey(MASTER, id))
assert.equal(new Set(keys).size, RECIPIENTS)
let worst = 0
for (let i = 0; i < RECIPIENTS; i++) for (let j = i + 1; j < RECIPIENTS; j++) {
  const a = pattern(keys[i], 1536), b2 = pattern(keys[j], 1536)
  worst = Math.max(worst, Math.abs(a.reduce((s, v, k) => s + v * b2[k], 0)))
}
console.log("largest overlap of two recipients' patterns", worst, "of 1536 (4 sigma =", Math.round(4 * Math.sqrt(1536)), ")")
assert.ok(worst < 4 * Math.sqrt(1536))
const copies = keys.map((k) => embed(g.px, k, STRENGTH))
const tr = (px: number[]) => trace(px, 48, 32, MASTER, RECIPIENTS)
const line = (t: ReturnType<typeof tr>, ids: number[]) => ids.map((i) => `${i}:${f2(t.z[i])}`).join(" ")
let t = tr(addNoise(brighten(copies[5], 20), 8))
assert.equal(line(t, [0, 1, 2, 3, 4, 5, 6, 7]), "0:1.28 1:0.90 2:1.44 3:0.67 4:0.40 5:11.45 6:-1.04 7:-0.50")
assert.deepEqual(t.accused, [5])
assert.equal(f2(t.limit), "5.16")
t = tr(average([copies[2], copies[6]]))
assert.deepEqual([t.accused, line(t, [2, 6])], [[2, 6], "2:8.71 6:6.19"])
t = tr(average([copies[2], copies[5], copies[6]]))
assert.deepEqual([t.accused, line(t, [2, 5, 6])], [[2], "2:6.10 5:4.55 6:3.48"])
t = tr(interleave([copies[2], copies[6]]))
assert.deepEqual(t.accused, [2, 6])
t = tr(g.px)
assert.deepEqual(t.accused, [], "an unmarked picture accuses nobody")
// averaging k copies divides each score by about k
const z1 = tr(copies[2]).z[2]
const group = [2, 0, 6, 1]
const zk = [2, 3, 4].map((k) => tr(average(group.slice(0, k).map((i) => copies[i]))).z[2])
console.log("one copy", f2(z1), "averaged over 2, 3, 4:", zk.map(f2).join(" "))
assert.deepEqual(average([[0], [1]]), [1])
assert.deepEqual(average([[2], [4]]), [3])
assert.deepEqual(average([[10, 20, 30]]), [10, 20, 30])

// the signed label
assert.equal(toHex(sha256(fromText("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
assert.equal(pictureHash(m), createHash("sha256").update(Uint8Array.from(m)).digest("hex"))
const priv = createPrivateKey({ key: Buffer.from("302e020100300506032b657004220420" + SIGN_SEED, "hex"), format: "der", type: "pkcs8" })
const pub = createPublicKey(priv)
assert.equal(pub.export({ format: "der", type: "spki" }).subarray(-32).toString("hex"), "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "RFC 8032 test 1 public key")
const label = Buffer.from(manifestBytes(copies[5]))
assert.equal(label.toString(), manifestText(copies[5]))
const sig = edSign(null, label, priv)
assert.equal(LABEL_RECIPIENT, 5)
assert.equal(sig.toString("hex"), LABEL_SIGNATURE, "the signature printed by the listings")
assert.ok(!edVerify(null, Buffer.from(manifestText(copies[5], "Someone Else")), pub, sig), "an edited creator name breaks the signature")
assert.ok(edVerify(null, label, pub, sig))
assert.ok(!edVerify(null, Buffer.from(manifestBytes(brighten(copies[5], 1))), pub, sig), "a label for another picture does not carry this signature")
assert.notEqual(manifestText(copies[5]), manifestText(brighten(copies[5], 1)), "one brightened value changes the hash")
assert.equal(f2(tr(brighten(copies[5], 1)).z[5]), "13.64", "the mark outlives the label's break")
console.log("all checks passed")
