// Checks lib/classical.ts. Run: node lib/__checks__/classical.check.ts
import assert from "node:assert/strict"
import * as c from "../classical.ts"

const eq = (a: unknown, b: unknown, msg: string) => { assert.deepEqual(a, b, msg); console.log("ok   ", msg) }

// Published example: Wikipedia, Caesar cipher, a shift of 3 to the left (T becomes Q).
eq(c.caesar("THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG", -3), "QEB NRFZH YOLTK CLU GRJMP LSBO QEB IXWV ALD", "caesar: Wikipedia example, shift -3")
// Published example: Wikipedia, Vigenère cipher, running key section: ATTACKATDAWN with GO then CAT gives IHSQIRIHCQCU, the same as the key IOZQGH.
eq(c.vigenere(c.vigenere("ATTACKATDAWN", "GO"), "CAT"), "IHSQIRIHCQCU", "vigenere: two keys in turn")
eq(c.vigenere("ATTACKATDAWN", "IOZQGH"), "IHSQIRIHCQCU", "vigenere: the one equal key")
eq(c.vigenere("IHSQIRIHCQCU", "IOZQGH", true), "ATTACKATDAWN", "vigenere: decrypts")
// ROT13 undoes itself.
eq(c.caesar(c.caesar("HELLO, WORLD", 13), 13), "HELLO, WORLD", "rot13 twice is the identity")

// Running example.
eq(c.caesar(c.SHORT, c.SHIFT), "PHHW PH DW QRRQ", "caesar of the running message")
eq(c.vigenere(c.SHORT, c.KEYWORD), "DMZX DV IO RFFV", "vigenere of the running message")
eq(c.vigenere(c.SHORT, "D"), c.caesar(c.SHORT, 3), "one-letter key is a Caesar")
eq(c.vigenere(c.vigenere(c.SHORT, c.KEYWORD), c.KEYWORD, true), c.SHORT, "vigenere round trip")
eq(c.substitute(c.SHORT, c.KEYBOARD), "DTTZ DT QZ FGGF", "substitution with the keyboard key")
eq(c.shiftLetter("X", 3), "A", "wrap from Z to A")
eq(c.shiftLetter("B", -3), "Y", "negative shift wraps")
eq(new Set(c.KEYBOARD).size, 26, "keyboard key is a permutation")
eq(c.ENGLISH.length, 26, "26 frequencies")
eq(c.ENGLISH.reduce((a, b) => a + b), 1004, "frequencies sum to 1004 parts per thousand after rounding")

// Counting.
const plain = c.PARAGRAPH.toUpperCase(), L = c.lettersOnly(plain)
eq(L.length, 691, "the paragraph has 691 letters")
eq(c.countLetters(plain).slice(0, 5), [58, 12, 11, 36, 89], "counts A to E")
const sum = (a: number[]) => a.reduce((x, y) => x + y)
eq(sum(c.countLetters(c.caesar(plain, 3))), 691, "caesar keeps the letter count")
eq([...c.countLetters(plain)].sort().join(), [...c.countLetters(c.substitute(plain, c.KEYBOARD))].sort().join(), "substitution only renames the counts")
eq(c.crackCaesar(c.caesar(c.SHORT, 3)), 3, "crack caesar on the short message")
eq(c.crackCaesar(c.caesar(L, 17)), 17, "crack caesar on the paragraph")
eq(c.scores(c.caesar(L, 3)).indexOf(Math.max(...c.scores(c.caesar(L, 3)))), 3, "best score at the true shift")

// Index of coincidence.
const ct = c.vigenere(L, c.KEYWORD)
eq(c.ioc(plain).toFixed(4), "0.0669", "English paragraph ioc")
eq(c.ioc(ct).toFixed(4), "0.0463", "vigenere ciphertext ioc is flat")
eq(c.ioc(c.caesar(L, 3)).toFixed(4), "0.0669", "caesar keeps the ioc")
eq(c.keyLengthScores(ct).map((v) => v.toFixed(4)).slice(0, 10), ["0.0463", "0.0462", "0.0460", "0.0461", "0.0668", "0.0459", "0.0460", "0.0458", "0.0455", "0.0657"], "average column ioc peaks at 5 and 10")
eq(c.crackVigenere(ct), { length: 5, key: "RIVER" }, "crack finds length 5 and RIVER")
eq(c.columns("MEET ME AT NOON", 4), ["MMN", "EEO", "EAO", "TTN"], "columns")
eq(c.columns("MEET ME AT NOON", 4).join(""), "MMNEEOEAOTTN", "transposition reads the columns")
eq(c.repeatVotes(ct).find((v) => v.length === 5)!.votes, 47, "kasiski votes for 5")
eq(Math.max(...c.repeatVotes(ct).map((v) => v.votes)), 47, "5 has the most votes")

// Size of the substitution key space, and how long a billion keys a second would take.
eq(c.FACTORIAL_26.toString(), "403291461126605635584000000", "26 factorial")
eq((Number(c.FACTORIAL_26) / 1e9 / 31_557_600 / 1e9).toFixed(1), "12.8", "billions of years at a billion keys a second")

// How much text the crack needs (5-letter keys, 300 random keys per row, same seed every time). These are the numbers quoted in the lesson.
export const RATES = [50, 100, 150, 200, 300, 500].map((n) => [n, c.successRate(5, n)])
eq(RATES, [[50, 0.05333333333333334], [100, 0.54], [150, 0.7966666666666666], [200, 0.9066666666666666], [300, 1], [500, 1]], "success rate by length")
console.log("classical: all checks passed")
