// A toy A/B forensic watermark: a 24-bit session ID plus a CRC-8 check, spelled out one bit per segment as variant A (0) or B (1),
// read back from a damaged leak by majority vote, and compared with every known session. A toy of our own, not a real system.
const SEGMENTS = 160 // a made-up live event: 160 segments of 6 seconds
const ALICE = 7381920, BOB = 12906054, CAROL = 2218377

// @step crc
function crc8(bytes: number[]): number {
  let c = 0
  for (const b of bytes) {
    c ^= b // @note Bring the next byte into the running value.
    for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff // @note Eight times: shift left, and when a 1 falls off the top, XOR in the polynomial 0x07 (7 in hex).
  }
  return c
}
// @end

// @step frame
const bitsOf = (v: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (n - 1 - i)) % 2)
const idBytes = (id: number) => [Math.floor(id / 65536) % 256, Math.floor(id / 256) % 256, id % 256]
function frame(id: number): number[] {
  return [...bitsOf(id, 24), ...bitsOf(crc8(idBytes(id)), 8)] // @note 24 bits of ID, then 8 bits of check: 32 bits, most significant first.
}
// @end

// @step schedule
function schedule(id: number): string {
  const f = frame(id)
  let out = ""
  for (let s = 0; s < SEGMENTS; s++) out += f[s % 32] ? "B" : "A" // @note Segment s carries frame bit s mod 32, so the 32 bits repeat five times along 160 segments.
  return out
}
// @end

// @step damage
function damage(copy: string, cut: number): string {
  let out = ""
  for (let s = 0; s < copy.length; s++) {
    let c = copy[s]
    if (s < cut || s % 11 === 5) c = "?" // @note "?" is a segment that is missing or cannot be read: the first ones were cut off, and every 11th is unreadable.
    else if (s % 29 === 3) c = c === "A" ? "B" : "A" // @note Every 29th is read the wrong way round.
    out += c
  }
  return out
}
// @end

// @step read
function vote(readings: string[]): number {
  const a = readings.filter((r) => r === "A").length
  const b = readings.filter((r) => r === "B").length
  return a === b ? -1 : b > a ? 1 : 0 // @note Majority of the readable repeats. No readings, or a tie, gives -1: unknown.
}
function extract(leak: string): { unknown: number; id: number | null; readable: number } {
  const bits: number[] = []
  for (let p = 0; p < 32; p++) {
    const r: string[] = []
    for (let s = p; s < leak.length; s += 32) r.push(leak[s]) // @note The readings of frame bit p are the segments p, p + 32, p + 64 and so on.
    bits.push(vote(r))
  }
  const readable = [...leak].filter((c) => c !== "?").length
  const unknown = bits.filter((b) => b < 0).length
  if (unknown) return { unknown, id: null, readable } // @note One unknown bit and there is no ID. The code does not guess.
  const num = (a: number[]) => a.reduce((x, y) => x * 2 + y, 0)
  const id = num(bits.slice(0, 24))
  return { unknown, id: num(bits.slice(24)) === crc8(idBytes(id)) ? id : null, readable } // @note The check must match the ID. If not, some bits are wrong and nothing is accused.
}
// @end

// @step compare
function matches(leak: string, mine: string): number {
  let n = 0
  for (let s = 0; s < leak.length; s++) if (leak[s] !== "?" && leak[s] === mine[s]) n++ // @note Count the readable segments where the leak and this session's schedule agree.
  return n
}
function nearest(leak: string): string {
  const ids = [ALICE, BOB, CAROL]
  for (let i = 1; ids.length < 2000; i++) ids.push((i * 2654435761 + 40503) % 16777216) // @note 2000 made-up sessions, alice, bob and carol among them.
  const ranked = ids.map((id) => ({ id, agree: matches(leak, schedule(id)) })).sort((x, y) => y.agree - x.agree || x.id - y.id)
  return ranked.slice(0, 3).map((r) => `${r.id}:${r.agree}`).join(" ") // @note The three sessions that agree with the leak most.
}
// @end

function mix(a: string, b: string, alternate: boolean): string {
  let out = ""
  for (let s = 0; s < a.length; s++) out += (alternate ? s % 2 === 0 : s < a.length / 2) ? a[s] : b[s]
  return out
}
function report(label: string, leak: string) {
  const e = extract(leak)
  console.log(`${label}: readable ${e.readable} unknown ${e.unknown} id ${e.id === null ? "none" : e.id}`)
}

const alice = schedule(ALICE), bob = schedule(BOB)
console.log(`alice frame ${frame(ALICE).join("")} crc ${crc8(idBytes(ALICE))}`)
console.log(`alice copy ${alice.slice(0, 40)}`)
report("damaged (cut 30)", damage(alice, 30))
report("heavy (cut 100)", damage(alice, 100))
for (const [name, alt] of [["alternate", true], ["halves", false]] as const) {
  const m = mix(alice, bob, alt)
  report(name + " mix", m)
  console.log("  nearest " + nearest(m))
  console.log(`  alice ${matches(m, alice)} bob ${matches(m, bob)}`)
}
