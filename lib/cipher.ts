// Pure helpers for the home page mini-demo. No UI here; each variant draws its own.

/** Caesar shift on A–Z / a–z, other characters pass through. */
export function caesar(text: string, shift: number): string {
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97
    return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26 + 26) % 26 + base)
  })
}

const enc = new TextEncoder()

/** XOR each UTF-8 byte of text with a repeating key; returns byte arrays for drawing. */
export function xorBytes(text: string, key: string) {
  const plain = Array.from(enc.encode(text))
  const k = Array.from(enc.encode(key || "\0"))
  const keyStream = plain.map((_, i) => k[i % k.length])
  const cipher = plain.map((b, i) => b ^ keyStream[i])
  return { plain, keyStream, cipher }
}

export const hex = (b: number) => b.toString(16).padStart(2, "0")
export const bits = (b: number) => b.toString(2).padStart(8, "0")

if (process.env.NODE_ENV === "test") {
  // self-check: `NODE_ENV=test npx tsx lib/cipher.ts`
  const assert = (c: boolean, m: string) => { if (!c) throw new Error(m) }
  assert(caesar("Hello, Zz", 3) === "Khoor, Cc", "caesar")
  assert(caesar(caesar("Round trip", 7), -7) === "Round trip", "caesar inverse")
  const { plain, cipher, keyStream } = xorBytes("hi", "k")
  assert(cipher.every((c, i) => (c ^ keyStream[i]) === plain[i]), "xor inverse")
  console.log("cipher ok")
}
