// The Enigma I rotor machine: wirings, stepping (with the double step), plugboard, encryption, key-space counts and crib placement.
// Every number the Enigma lesson shows comes from here. Wirings: Wikipedia, "Enigma rotor details" (checked in enigma.check.ts).
export const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
export const ROTORS: Record<string, string> = {
  I: "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
  II: "AJDKSIRUXBLHWTMCQGZNPYFVOE",
  III: "BDFHJLCPRTXVZNYEIWGAKMUSQO",
  IV: "ESOVPZJAYQUIRHXLNFTGKDCMWB",
  V: "VZBRGITYUPSDNHLXAWMJQOFECK",
}
/** The window letter at which a rotor carries the rotor on its left one step on the next key press. */
export const NOTCH: Record<string, string> = { I: "Q", II: "E", III: "V", IV: "J", V: "Z" }
export const REFLECTOR_B = "YRUHQSLDPXNGOKMIEBFZCWVJAT"

export const idx = (ch: string) => ALPHA.indexOf(ch)
const mod = (n: number) => ((n % 26) + 26) % 26

/** order: rotor names left to right; rings and pos: numbers 0 to 25, left to right; plugs: pairs such as "AM FI". */
export type Settings = { order: string[]; rings: number[]; pos: number[]; plugs: string }

/** The three-letter window reading, such as "ADU", as three numbers. */
export const win = (s: string) => Array.from(s, idx)
export const winText = (p: number[]) => p.map((n) => ALPHA[n]).join("")

/** The plugboard as a list of 26 numbers: a cable swaps two letters, every other letter stays. Throws on a repeated letter. */
export function plugMap(plugs: string): number[] {
  const m = Array.from({ length: 26 }, (_, i) => i)
  const seen = new Set<string>()
  for (const pair of plugs.split(/\s+/).filter(Boolean)) {
    if (pair.length !== 2 || pair[0] === pair[1]) throw new Error(`bad cable ${pair}`)
    for (const ch of pair) {
      if (seen.has(ch) || idx(ch) < 0) throw new Error(`letter ${ch} used twice`)
      seen.add(ch)
    }
    m[idx(pair[0])] = idx(pair[1])
    m[idx(pair[1])] = idx(pair[0])
  }
  return m
}

/** What a key press does to the window before the lamp lights: the right rotor always steps, the middle when the right one
 *  is on its notch, and the middle one also steps (taking the left with it) when it is itself on its notch: the double step. */
export function step(pos: number[], order: string[]): number[] {
  const [l, m, r] = pos
  const midOnNotch = m === idx(NOTCH[order[1]])
  const rightOnNotch = r === idx(NOTCH[order[2]])
  return [midOnNotch ? mod(l + 1) : l, midOnNotch || rightOnNotch ? mod(m + 1) : m, mod(r + 1)]
}

/** One pass through one rotor. offset is the rotor's turn: window position minus ring setting. */
export const forward = (c: number, wiring: string, offset: number) => mod(idx(wiring[mod(c + offset)]) - offset)
export const backward = (c: number, wiring: string, offset: number) => mod(wiring.indexOf(ALPHA[mod(c + offset)]) - offset)

export type Stage = { name: string; letter: number }
/** The path of one letter, with the rotors already stepped to pos: plugboard, right, middle, left rotor, reflector, left, middle, right, plugboard. */
export function path(c: number, pos: number[], s: Settings): Stage[] {
  const plug = plugMap(s.plugs)
  const off = pos.map((p, i) => p - s.rings[i])
  const out: Stage[] = [{ name: "key", letter: c }]
  c = plug[c]
  out.push({ name: "plugboard", letter: c })
  for (const i of [2, 1, 0]) { c = forward(c, ROTORS[s.order[i]], off[i]); out.push({ name: `${s.order[i]} in`, letter: c }) }
  c = idx(REFLECTOR_B[c])
  out.push({ name: "reflector", letter: c })
  for (const i of [0, 1, 2]) { c = backward(c, ROTORS[s.order[i]], off[i]); out.push({ name: `${s.order[i]} back`, letter: c }) }
  c = plug[c]
  out.push({ name: "lamp", letter: c })
  return out
}

/** Encrypt (or decrypt: the same call) a text of capital letters. Returns the text and the window after each key press. */
export function run(text: string, s: Settings): { out: string; windows: number[][] } {
  let pos = s.pos
  let out = ""
  const windows: number[][] = []
  for (const ch of text) {
    pos = step(pos, s.order)
    windows.push(pos)
    out += ALPHA[path(idx(ch), pos, s).at(-1)!.letter]
  }
  return { out, windows }
}
export const encrypt = (text: string, s: Settings) => run(text, s).out

// --- the running example ---------------------------------------------------------------------------------------
export const BASE: Settings = { order: ["I", "II", "III"], rings: [0, 0, 0], pos: [0, 0, 0], plugs: "" }
export const PLUGGED: Settings = { ...BASE, plugs: "AM FI NV PS TU WZ" }
export const MESSAGE = "HELLOWORLD"

// --- counting --------------------------------------------------------------------------------------------------
const fact = (n: bigint): bigint => (n <= 1n ? 1n : n * fact(n - 1n))
/** Ways to plug k cables into 26 letters: choose 2k letters, then pair them up. 26! / ((26 - 2k)! k! 2^k). */
export const plugboardCount = (k: number) => fact(26n) / (fact(BigInt(26 - 2 * k)) * fact(BigInt(k)) * 2n ** BigInt(k))
export function keySpace(rotors = 5, cables = 10) {
  const orders = BigInt(rotors * (rotors - 1) * (rotors - 2))
  const positions = 26n ** 3n
  const plugs = plugboardCount(cables)
  return { orders, positions, plugs, total: orders * positions * plugs }
}
/** Bits of a count: the length of its binary form, less the fraction, as log2 rounded to a tenth. */
export function bits(n: bigint): number {
  const len = n.toString(2).length
  const top = Number(n >> BigInt(Math.max(0, len - 40))) / 2 ** Math.min(40, len)
  return Math.round((len - 1 + Math.log2(top * 2)) * 10) / 10
}
/** Key presses until the three windows return to where they began (rotors I, II, III from AAA). */
export function period(order = BASE.order): number {
  let p = [0, 0, 0]
  let n = 0
  do { p = step(p, order); n++ } while (p.some((v) => v !== 0))
  return n
}

// --- cribs -----------------------------------------------------------------------------------------------------
/** A guessed plaintext can sit at an offset only if no letter of it equals the ciphertext letter above it. */
export const cribFits = (cipher: string, crib: string, at: number) =>
  at >= 0 && at + crib.length <= cipher.length && [...crib].every((ch, i) => ch !== cipher[at + i])
export function cribOffsets(cipher: string, crib: string): number[] {
  const out: number[] = []
  for (let at = 0; at + crib.length <= cipher.length; at++) if (cribFits(cipher, crib, at)) out.push(at)
  return out
}
