// A toy A/B forensic watermark for "Forensic watermarking": a 24-bit session ID plus an 8-bit check, spelled out one bit per
// segment as variant A (0) or B (1), repeated along the event, read back from a damaged leak, and compared against sessions.
// A toy of our own. Real systems (ETSI TS 104 002 describes the delivery side) differ in how bits are placed and protected.

export const SEG_SECONDS = 6
export const EVENT_SEGMENTS = 160 // a made-up live event of 16 minutes
export const ID_BITS = 24
export const CRC_BITS = 8
export const FRAME_BITS = ID_BITS + CRC_BITS
export const ALICE = 7381920
export const BOB = 12906054
export const CAROL = 2218377
export type Variant = "A" | "B" | "?"

/** CRC-8 with polynomial 0x07, start 0, no reflection (the CRC catalogue calls it CRC-8/SMBUS). */
export function crc8(bytes: number[]): number {
  let c = 0
  for (const b of bytes) {
    c ^= b
    for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff
  }
  return c
}

export const idBytes = (id: number) => [Math.floor(id / 65536) % 256, Math.floor(id / 256) % 256, id % 256]
const bitsOf = (v: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (n - 1 - i)) % 2)

/** The 32 bits of a session: 24 ID bits, then the CRC-8 of the three ID bytes, most significant bit first. */
export function frameBits(id: number): number[] {
  return [...bitsOf(id, ID_BITS), ...bitsOf(crc8(idBytes(id)), CRC_BITS)]
}

/** The A/B choice for each segment: segment s carries frame bit s mod 32. */
export function schedule(id: number, n = EVENT_SEGMENTS): string {
  const f = frameBits(id)
  let out = ""
  for (let s = 0; s < n; s++) out += f[s % FRAME_BITS] ? "B" : "A"
  return out
}

/** Damage a copy: the first `cut` segments are gone, every 11th later one is unreadable, every 29th later one reads the wrong way. */
export function damage(copy: string, cut: number): string {
  let out = ""
  for (let s = 0; s < copy.length; s++) {
    let c = copy[s]
    if (s < cut || s % 11 === 5) c = "?"
    else if (s % 29 === 3) c = c === "A" ? "B" : "A"
    out += c
  }
  return out
}

/** Two sessions mixed by a pirate: "alternate" takes a's even segments and b's odd ones, "halves" a's first half and b's second. */
export function mix(a: string, b: string, how: "alternate" | "halves"): string {
  let out = ""
  for (let s = 0; s < a.length; s++) out += (how === "alternate" ? s % 2 === 0 : s < a.length / 2) ? a[s] : b[s]
  return out
}

/** One bit from the readings of one frame position: majority of A and B; -1 when nothing was read or A and B tie. */
export function vote(readings: string[]): number {
  const a = readings.filter((r) => r === "A").length
  const b = readings.filter((r) => r === "B").length
  return a === b ? -1 : b > a ? 1 : 0
}

export type Extract = { bits: number[]; unknown: number[]; id: number | null; crcOk: boolean; readable: number }
/** Read a leaked copy: vote each frame position over its repeats, then check the CRC. No ID is returned unless every bit is known and the CRC holds. */
export function extract(leak: string): Extract {
  const bits: number[] = []
  const unknown: number[] = []
  for (let p = 0; p < FRAME_BITS; p++) {
    const r: string[] = []
    for (let s = p; s < leak.length; s += FRAME_BITS) r.push(leak[s])
    const v = vote(r)
    bits.push(v)
    if (v < 0) unknown.push(p)
  }
  const readable = [...leak].filter((c) => c !== "?").length
  if (unknown.length) return { bits, unknown, id: null, crcOk: false, readable }
  const num = (a: number[]) => a.reduce((x, y) => x * 2 + y, 0)
  const id = num(bits.slice(0, ID_BITS))
  const ok = num(bits.slice(ID_BITS)) === crc8(idBytes(id))
  return { bits, unknown, id: ok ? id : null, crcOk: ok, readable }
}

/** How many readable segments of a leak agree with a session's own schedule. */
export function matches(leak: string, mine: string): number {
  let n = 0
  for (let s = 0; s < leak.length; s++) if (leak[s] !== "?" && leak[s] === mine[s]) n++
  return n
}

/** Made-up session IDs: alice, bob, carol, then `count - 3` more spread over the 24-bit range. */
export function sessions(count = 2000): number[] {
  const out = [ALICE, BOB, CAROL]
  for (let i = 1; out.length < count; i++) out.push(((i * 2654435761 + 40503) % 16777216))
  return out
}

/** Every session ranked by agreement with the leak, best first. */
export function rank(leak: string, ids: number[], n = EVENT_SEGMENTS): { id: number; agree: number }[] {
  return ids.map((id) => ({ id, agree: matches(leak, schedule(id, n)) })).sort((x, y) => y.agree - x.agree || x.id - y.id)
}

/** Segments needed to spell `bits` bits when each segment has `variants` variants (a power of 2). */
export function segmentsNeeded(bits: number, variants: number): number {
  let per = 0
  for (let v = variants; v > 1; v = v / 2) per++
  return Math.ceil(bits / per)
}

const line = (label: string, leak: string) => {
  const e = extract(leak)
  return `${label}: readable ${e.readable} unknown ${e.unknown.length} id ${e.id === null ? "none" : e.id}`
}
const top3 = (leak: string) => "  nearest " + rank(leak, sessions()).slice(0, 3).map((r) => `${r.id}:${r.agree}`).join(" ")
const both = (leak: string) => `  alice ${matches(leak, schedule(ALICE))} bob ${matches(leak, schedule(BOB))}`

/** The printed story of the listing: the same lines in all five languages. */
export function story(): string[] {
  const a = schedule(ALICE), b = schedule(BOB)
  const out = [
    `alice frame ${frameBits(ALICE).join("")} crc ${crc8(idBytes(ALICE))}`,
    `alice copy ${a.slice(0, 40)}`,
    line("damaged (cut 30)", damage(a, 30)),
    line("heavy (cut 100)", damage(a, 100)),
  ]
  for (const how of ["alternate", "halves"] as const) {
    const m = mix(a, b, how)
    out.push(line(how + " mix", m), top3(m), both(m))
  }
  return out
}
