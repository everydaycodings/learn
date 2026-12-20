// Classical ciphers on the letters A to Z, and the counting that breaks them. Every number in the lesson comes from here.
// Messages are written in capitals; anything that is not A to Z passes through unchanged.

export const A = 65 // character code of "A"

/** English letter frequencies in parts per thousand (A to Z), the percentages of Lewand, "Cryptological Mathematics" (MAA, 2000), p. 36,
 *  as tabulated at https://en.wikipedia.org/wiki/Letter_frequency, rounded to a whole part per thousand. */
export const ENGLISH = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1]

export const isLetter = (ch: string) => ch >= "A" && ch <= "Z"
const mod = (a: number, n: number) => ((a % n) + n) % n

/** Move one capital letter k places along the alphabet, wrapping round from Z to A. k may be negative. */
export function shiftLetter(ch: string, k: number): string {
  if (!isLetter(ch)) return ch
  return String.fromCharCode(A + mod(ch.charCodeAt(0) - A + k, 26))
}

export const caesar = (text: string, k: number) => Array.from(text, (ch) => shiftLetter(ch, k)).join("")

/** Vigenère: letter i of the message moves by the key letter i (A = 0 ... Z = 25). The key only advances on letters. */
export function vigenere(text: string, key: string, decrypt = false): string {
  let n = 0
  return Array.from(text, (ch) => {
    if (!isLetter(ch)) return ch
    const k = key.charCodeAt(n++ % key.length) - A
    return shiftLetter(ch, decrypt ? -k : k)
  }).join("")
}

/** How many times each letter A to Z appears. */
export function countLetters(text: string): number[] {
  const c = new Array<number>(26).fill(0)
  for (const ch of text) if (isLetter(ch)) c[ch.charCodeAt(0) - A]++
  return c
}

/** Match of a ciphertext against English if it was shifted by `shift`: plain letter i shows up as cipher letter i + shift. Higher is better. */
export const scoreShift = (counts: number[], shift: number) => ENGLISH.reduce((s, p, i) => s + counts[(i + shift) % 26] * p, 0)

export const scores = (text: string) => { const c = countLetters(text); return Array.from({ length: 26 }, (_, k) => scoreShift(c, k)) }

/** The shift that makes `text` look most like English (the lowest on a tie). */
export function crackCaesar(text: string): number {
  const s = scores(text)
  let best = 0
  for (let k = 1; k < 26; k++) if (s[k] > s[best]) best = k
  return best
}

export const lettersOnly = (text: string) => Array.from(text).filter(isLetter).join("")

/** Write the letters in rows of n and read them down the n columns. */
export function columns(text: string, n: number): string[] {
  const l = lettersOnly(text)
  return Array.from({ length: n }, (_, c) => Array.from(l).filter((_, i) => i % n === c).join(""))
}

/** Index of coincidence: the chance that two letters picked from the text are the same letter. English about 0.066, random letters 1/26 = 0.0385. */
export function ioc(text: string): number {
  const c = countLetters(text), n = c.reduce((a, b) => a + b, 0)
  return n < 2 ? 0 : c.reduce((a, v) => a + v * (v - 1), 0) / (n * (n - 1))
}

/** Average index of coincidence of the columns, for each key length 1 to max. */
export const keyLengthScores = (text: string, max = 12) => Array.from({ length: max }, (_, i) => {
  const cols = columns(text, i + 1)
  return cols.reduce((a, c) => a + ioc(c), 0) / cols.length
})

/** The shortest key length whose columns look like English. A multiple of the true length scores as high, so the shortest wins. */
export function guessKeyLength(text: string, max = 12): number {
  const s = keyLengthScores(text, max), top = Math.max(...s)
  return s.findIndex((v) => v >= top - 0.006) + 1
}

/** The key whose letters are the best shift of each column. */
export const crackKey = (text: string, n: number) => columns(text, n).map((c) => String.fromCharCode(A + crackCaesar(c))).join("")

/** Whole attack: find the key length, then each column. */
export function crackVigenere(text: string, max = 12) {
  const length = guessKeyLength(text, max)
  return { length, key: crackKey(text, length) }
}

/** Kasiski: every repeated 3-letter piece of the letters-only text, with the distance between its first two places. */
export function repeats(text: string, size = 3) {
  const l = lettersOnly(text), seen = new Map<string, number>(), out: { piece: string; at: number; distance: number }[] = []
  for (let i = 0; i + size <= l.length; i++) {
    const p = l.slice(i, i + size), j = seen.get(p)
    if (j === undefined) seen.set(p, i)
    else if (!out.some((o) => o.piece === p)) out.push({ piece: p, at: j, distance: i - j })
  }
  return out
}

/** For each candidate key length 2 to max: how many repeat distances it divides evenly. */
export const repeatVotes = (text: string, max = 12) => Array.from({ length: max - 1 }, (_, i) => ({ length: i + 2, votes: repeats(text).filter((r) => r.distance % (i + 2) === 0).length }))

/** 26 x 25 x ... x 1, written out. */
export const FACTORIAL_26 = Array.from({ length: 26 }, (_, i) => BigInt(i + 1)).reduce((a, b) => a * b, 1n)

/** Substitution: each letter has its own partner. `key` lists the partners of A to Z. */
export const substitute = (text: string, key: string) => Array.from(text, (ch) => (isLetter(ch) ? key[ch.charCodeAt(0) - A] : ch)).join("")
export const KEYBOARD = "QWERTYUIOPASDFGHJKLZXCVBNM"

// The running example.
export const SHORT = "MEET ME AT NOON"
export const SHIFT = 3
export const KEYWORD = "RIVER"
export const PARAGRAPH =
  "The lighthouse keeper climbed the stairs each evening, as his father had done before him, and lit the great lamp just as the last of the daylight left the water. " +
  "He did not think of it as a duty. It was more like feeding an old friend who lived alone at the top of the house. " +
  "Ships passed in the dark and never knew his name, but every captain on that coast could find the harbour by the light he kept. " +
  "On winter nights the wind came in from the north and shook the windows, and he sat with a cup of tea and a book and listened to the sea. " +
  "When the fog rolled in he rang the bell by hand, once every minute, for as long as it took the morning to arrive. " +
  "Nobody thanked him, and he did not expect it. The work was simple, and the reward was knowing that somewhere out there, " +
  "a boat full of tired people was turning toward home because of a small yellow light in a window above the rocks."

/** Share of cracks that recover the whole key, over `trials` keys of `keyLength` random letters, each tried on a different stretch of the paragraph.
 *  The same simple generator and seed every time, so the table in the lesson can be checked. */
export function successRate(keyLength: number, length: number, trials = 300): number {
  const l = lettersOnly(PARAGRAPH.toUpperCase())
  let s = 12345, ok = 0
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
  for (let t = 0; t < trials; t++) {
    const key = Array.from({ length: keyLength }, () => String.fromCharCode(A + Math.floor(rnd() * 26))).join("")
    const off = Math.floor(rnd() * (l.length - length + 1))
    if (crackVigenere(vigenere(l.slice(off, off + length), key)).key === key) ok++
  }
  return ok / trials
}
