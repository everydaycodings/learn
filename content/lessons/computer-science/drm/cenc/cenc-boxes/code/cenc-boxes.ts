// Read the protection boxes of a CENC file: pssh, sinf (frma, schm, tenc) and senc, and refuse a senc that does not fit.
const hex = (s: string) => Buffer.from(s, "hex")
const FILE = hex(
  "0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000" +
    "0000005073696e660000000c66726d6161766331000000147363686d0000000063656e630001000000000028736368690000002074656e" +
    "6300000000000001087c745cac571cf7d74128e25c83c9a84e" +
    "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000160005" +
    "000000149f3b7a1c52d0e46a0002000500000015000500000015",
)
const SIZES = [50, 52, 52] // sample sizes, which a real player reads from the trun box
const SIZES_BAD = hex("0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000150005000000129f3b7a1c52d0e46a0002000500000015000500000015")
const COUNT_BAD = hex("0000003c73656e6300000002000000029f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e4690002000500000016000500000014")

// @step boxes
function boxes(data: Buffer, start: number, end: number): [string, number, number][] {
  const out: [string, number, number][] = []
  while (start < end) {
    const size = data.readUInt32BE(start)
    if (size < 8 || start + size > end) throw new Error("bad box size") // @note A box that is too small or runs past its parent is damage, not data.
    out.push([data.toString("latin1", start + 4, start + 8), start + 8, start + size])
    start += size
  }
  return out
}
// @end

function uuid(b: Buffer): string {
  const h = b.toString("hex")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// @step senc
function readSenc(data: Buffer, ivSize: number, sizes: number[]): [Buffer, [number, number][]][] {
  // senc is not self-describing: the IV size comes from tenc, the sample sizes from trun.
  const [[, p, end]] = boxes(data, 0, data.length)
  const withSub = (data[p + 3] & 2) !== 0 // @note Flag bit 2 says each entry has subsamples. Without it (audio) the whole sample is encrypted.
  const count = data.readUInt32BE(p + 4)
  if (count !== sizes.length) throw new Error(`senc has ${count} entries but the track has ${sizes.length} samples`)
  let o = p + 8
  const need = (n: number, i: number) => {
    if (o + n > end) throw new Error(`sample ${i}: senc ends ${o + n - end} bytes too early`)
  }
  const entries: [Buffer, [number, number][]][] = []
  for (let i = 0; i < count; i++) {
    need(ivSize, i)
    const iv = data.subarray(o, o + ivSize)
    o += ivSize
    const subs: [number, number][] = []
    if (withSub) {
      need(2, i)
      const n = data.readUInt16BE(o)
      o += 2
      need(6 * n, i)
      for (let k = 0; k < n; k++, o += 6) subs.push([data.readUInt16BE(o), data.readUInt32BE(o + 2)])
      const total = subs.reduce((a, [c, e]) => a + c + e, 0)
      if (total !== sizes[i]) throw new Error(`sample ${i}: subsamples cover ${total} bytes, sample is ${sizes[i]} bytes`) // @note The ranges must tile the sample exactly. Any gap or overlap means the file is wrong, so stop.
    }
    entries.push([iv, subs])
  }
  if (o !== end) throw new Error(`${end - o} bytes left over after ${count} samples (is the IV size ${ivSize} right?)`)
  return entries
}
// @end

// @step walk
const found: { ivSize: number; senc: Buffer } = { ivSize: 0, senc: Buffer.alloc(0) }

function walk(data: Buffer, start: number, end: number) {
  for (const [kind, p, e] of boxes(data, start, end)) {
    if (kind === "sinf" || kind === "schi") walk(data, p, e) // @note sinf and schi are containers: look inside. The others are leaves.
    else if (kind === "pssh") {
      const n = data.readUInt32BE(p + 20) // @note Version 1 lists key IDs. Version 0 has no list, and then the data is all there is.
      console.log(`pssh version ${data[p]}, system ${uuid(data.subarray(p + 4, p + 20))}, ${n} key ID, ${data.readUInt32BE(p + 24 + 16 * n)} data bytes`)
      for (let k = 0; k < n; k++) console.log("  key ID", data.toString("hex", p + 24 + 16 * k, p + 40 + 16 * k))
    } else if (kind === "frma") console.log("frma", data.toString("latin1", p, e))
    else if (kind === "schm") console.log("schm", data.toString("latin1", p + 4, p + 8))
    else if (kind === "tenc") {
      found.ivSize = data[p + 7] // @note One byte: how long each sample's IV is. senc needs it to know where one entry ends.
      console.log(`tenc protected ${data[p + 6]}, IV size ${data[p + 7]}, key ID ${data.toString("hex", p + 8, p + 24)}`)
    } else if (kind === "senc") found.senc = data.subarray(p - 8, e)
  }
}

walk(FILE, 0, FILE.length)
const entries = readSenc(found.senc, found.ivSize, SIZES)
console.log(`senc ${entries.length} samples`)
entries.forEach(([iv, subs], i) => console.log(`  sample ${i}: IV ${iv.toString("hex")}, subsamples ${subs.map(([c, e]) => `${c}+${e}`).join(" ")}`))
for (const [name, senc, ivs] of [["sizes", SIZES_BAD, 8], ["iv", found.senc, 16], ["count", COUNT_BAD, 8]] as const) {
  try {
    readSenc(senc, ivs, SIZES)
  } catch (err) {
    console.log(`bad ${name}: ${(err as Error).message}`)
  }
}
// @end
