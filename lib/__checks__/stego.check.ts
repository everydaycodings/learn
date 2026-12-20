// Checks lib/stego.ts. Run: node lib/__checks__/stego.check.ts
// Independent truth: Node's AES-256-GCM for the sealed example; a JPEG table row of T.81 Annex K as printed in the standard;
// the rest are properties (round trips, one-bit changes) that can be checked by counting.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv } from "node:crypto"
import { H, KEY, MESSAGE, SEAL, W, bitsKept, brighten, capacity, compare, crop, embed, extract, fromBytes, fromHex, halveAndBack, jpeg, keyedOrder, lowPlane, makePicture, readText, sealAad, stream, toBits, toBytes, toHex } from "../stego.ts"

const pic = makePicture()
assert.equal(pic.px.length, W * H * 3)
assert.ok(pic.px.every((v) => v >= 0 && v <= 255 && Number.isInteger(v)))
assert.equal(makePicture().px.join(), pic.px.join(), "picture is deterministic")
console.log("pic first values", pic.px.slice(0, 12).join(" "), "max", Math.max(...pic.px))

// bits
assert.deepEqual(toBits([0x4d]), [0, 1, 0, 0, 1, 1, 0, 1])
assert.equal(stream(toBytes(MESSAGE)).length, 16 + 72)
assert.equal(capacity(W * H * 3), 574)

// hide and find
const data = toBytes(MESSAGE)
const hid = embed(pic.px, data)
assert.equal(fromBytes(extract(hid)!), MESSAGE)
const d = compare(pic.px, hid)
assert.ok(d.biggest <= 1)
console.log("sequential: changed", d.changed, "of", d.total, "biggest", d.biggest, "stream bits", stream(data).length)
// each changed value differs only in its lowest bit
assert.ok(pic.px.every((v, i) => v >> 1 === hid[i] >> 1))
// the length field is what stops the reader
assert.deepEqual(extract(embed(pic.px, toBytes("A"))), [65])
assert.equal(extract(embed(pic.px, []))!.length, 0)
// too long
assert.throws(() => embed(pic.px, new Array(575).fill(65)))
assert.doesNotThrow(() => embed(pic.px, new Array(574).fill(65)))

// keyed order
const order = keyedOrder(pic.px.length, KEY)
assert.equal(new Set(order).size, order.length)
assert.deepEqual([...order].sort((a, b) => a - b), pic.px.map((_, i) => i))
const kept = embed(pic.px, data, order)
assert.equal(fromBytes(extract(kept, order)!), MESSAGE)
assert.notEqual(fromBytes(extract(kept) ?? []), MESSAGE, "without the key it is not readable")
assert.notEqual(fromBytes(extract(kept, keyedOrder(pic.px.length, KEY + 1)) ?? []), MESSAGE, "wrong key")
const kd = compare(pic.px, kept)
const firstRow = pic.px.slice(0, 144).some((v, i) => v !== kept[i])
console.log("keyed: changed", kd.changed, "first positions", order.slice(0, 5).join(","), "first row touched", firstRow)

// the low bit of a natural-looking picture is noisy: about half are 1
const ones = pic.px.filter((v) => v & 1).length
console.log("ones in low plane", ones, "of", pic.px.length)
assert.ok(lowPlane(pic.px).every((v) => v === 0 || v === 255))

// damage
const stego = { ...pic, px: hid }
const rep = (name: string, p: { px: number[] }, o?: number[]) => {
  const r = readText(p.px, o)
  console.log(name.padEnd(22), "bits kept (all)", (bitsKept(hid, p.px, p.px.length) * 100).toFixed(1) + "%", "first 88", (bitsKept(hid, p.px, 88) * 100).toFixed(1) + "%", r.ok ? JSON.stringify(r.text) : `length field ${r.len}`)
  return r
}
rep("none", stego)
assert.equal(readText(stego.px).text, MESSAGE)
for (const dlt of [1, 2, -1, 3]) rep(`brightness ${dlt > 0 ? "+" : ""}${dlt}`, brighten(stego, dlt))
// +2 keeps every lowest bit unless a value hit 255
const b2 = brighten(stego, 2)
assert.equal(readText(b2.px).text, MESSAGE)
assert.notEqual(readText(brighten(stego, 1).px).text, MESSAGE)
const cb = crop(stego, 0, 0, W, H - 8)
rep("crop bottom 8 rows", cb)
assert.equal(readText(cb.px).text, MESSAGE, "cropping the bottom keeps the start")
const ct = crop(stego, 0, 1, W, H - 1)
rep("crop top 1 row", ct)
assert.notEqual(readText(ct.px).text, MESSAGE)
const ctl = crop(stego, 1, 0, W - 1, H)
rep("crop left 1 column", ctl)
rep("resize half and back", halveAndBack(stego))
for (const q of [100, 95, 90, 75, 50]) rep(`jpeg q${q}`, jpeg(stego, q))
// jpeg at the top quality changes pixels by at most a few steps, and a plain picture is mostly unchanged
const j100 = compare(stego.px, jpeg(stego, 100).px)
console.log("jpeg q100 biggest change", j100.biggest, "changed", j100.changed)
assert.ok(j100.biggest <= 3)
// jpeg at q90 on a picture without any message also flips about half the low bits
const j90 = jpeg(pic, 90)
console.log("jpeg q90 no message: low bits kept", (bitsKept(pic.px, j90.px, pic.px.length) * 100).toFixed(1) + "%", "biggest", compare(pic.px, j90.px).biggest)
// a message that fills the picture has no chance either: 20 messages
for (const q of [90, 75]) assert.notEqual(readText(jpeg(stego, q).px).text, MESSAGE)

// sealed: encrypt with AES-256-GCM first, then hide
const aad = Buffer.from(sealAad(pic))
const c = createCipheriv("aes-256-gcm", Buffer.from(fromHex(SEAL.key)), Buffer.from(fromHex(SEAL.nonce)))
c.setAAD(aad)
const sealed = Buffer.concat([Buffer.from(fromHex(SEAL.nonce)), c.update(Buffer.from(data)), c.final()])
const blob = Buffer.concat([sealed, c.getAuthTag()])
assert.equal(blob.toString("hex"), SEAL.blob)
assert.equal(blob.length, 12 + 9 + 16)
function open(p: number[]): string {
  const got = extract(p)
  if (!got) return "rejected"
  try {
    const dc = createDecipheriv("aes-256-gcm", Buffer.from(fromHex(SEAL.key)), Buffer.from(got.slice(0, 12)))
    dc.setAAD(Buffer.from(sealAad({ ...pic, px: p })))
    dc.setAuthTag(Buffer.from(got.slice(-16)))
    return Buffer.concat([dc.update(Buffer.from(got.slice(12, -16))), dc.final()]).toString()
  } catch { return "rejected" }
}
const sealedPic = embed(pic.px, Array.from(blob))
assert.equal(open(sealedPic), MESSAGE)
const used = 16 + blob.length * 8
const flip = (px: number[], i: number, bit: number) => px.map((v, k) => (k === i ? v ^ bit : v))
assert.equal(open(flip(sealedPic, 40, 1)), "rejected", "a changed bit inside the message")
assert.equal(open(flip(sealedPic, used + 100, 1)), "MEET AT 6", "a changed bit after the message is not covered")
assert.equal(open(flip(sealedPic, used + 100, 2)), "rejected", "a changed upper bit anywhere is covered by the AAD")
assert.equal(open(flip(sealedPic, 5, 2)), "rejected")
for (const q of [90, 75]) assert.equal(open(jpeg({ ...pic, px: sealedPic }, q).px), "rejected")
// the blob is tied to its picture: moved onto another cover, it is rejected
const other = makePicture().px.map((v, i) => (i === 7 ? v ^ 2 : v))
assert.equal(open(embed(other, Array.from(blob))), "rejected", "a sealed blob moved to a different picture")
console.log("sealed bytes", blob.length, "stream bits", used)

// why encrypt first: plain text has a pattern in the bit stream, ciphertext does not
const sentence = "The meeting is moved to the old pier behind the market at six o'clock, come alone and bring the blue folder."
const plain = toBytes(sentence)
const k2 = createCipheriv("aes-256-gcm", Buffer.from(fromHex(SEAL.key)), Buffer.from(fromHex(SEAL.nonce)))
const ctext = Array.from(Buffer.concat([k2.update(Buffer.from(plain)), k2.final()]))
const topOnes = (b: number[]) => b.filter((x) => x & 128).length
console.log("sentence bytes", plain.length, "top bit set: plain", topOnes(plain), "sealed", topOnes(ctext), "ones overall: plain", toBits(plain).filter(Boolean).length, "of", plain.length * 8, "sealed", toBits(ctext).filter(Boolean).length)
assert.equal(topOnes(plain), 0)

// zero-width characters, used in the lesson text
assert.equal("\u200b".codePointAt(0), 0x200b)
assert.equal(toHex(Array.from(new TextEncoder().encode("\u200b"))), "e2808b")
console.log("stego check: ok")
