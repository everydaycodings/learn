// The running example, computed once from lib/classical.ts and shared by every figure on the page.
import { KEYBOARD, KEYWORD, PARAGRAPH, SHIFT, caesar, countLetters, lettersOnly, substitute, vigenere, ENGLISH } from "@/lib/classical"

export const LETTERS = lettersOnly(PARAGRAPH.toUpperCase()) // 691 capital letters, no spaces
export const TEXTS = {
  plain: LETTERS,
  caesar: caesar(LETTERS, SHIFT),
  substitution: substitute(LETTERS, KEYBOARD),
  vigenere: vigenere(LETTERS, KEYWORD),
}
export type TextId = keyof typeof TEXTS
export const NAMES: Record<TextId, string> = {
  plain: "Plain English",
  caesar: `Caesar, shift ${SHIFT}`,
  substitution: "Substitution",
  vigenere: `Vigenère, key ${KEYWORD}`,
}
export const share = (text: string) => { const c = countLetters(text), n = c.reduce((a, b) => a + b, 0) || 1; return c.map((v) => v / n) }
/** English frequencies as shares (0 to 1), laid over ciphertext letter j when the shift is s: ciphertext letter j is plain letter j - s. */
export const englishAt = (s: number) => Array.from({ length: 26 }, (_, j) => ENGLISH[(j - s + 26) % 26] / 1000)
export const letter = (i: number) => String.fromCharCode(65 + i)
export const top = (shares: number[]) => shares.indexOf(Math.max(...shares))
