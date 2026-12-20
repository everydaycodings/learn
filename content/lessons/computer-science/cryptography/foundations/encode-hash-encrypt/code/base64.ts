// Base64 from scratch (RFC 4648). No library: only arrays of numbers and a 64-character alphabet.
// @step alphabet
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/" // @note Number 0 is A, 25 is Z, 26 is a, 51 is z, 52 is 0, 61 is 9, 62 is + and 63 is /. Six bits can hold 0 to 63, so this is one character per six bits.
// @end

function encode(data: number[]): string {
  let out = ""
  for (let i = 0; i < data.length; i += 3) { // @note Three bytes at a time: 24 bits, which is exactly four groups of six.
    const group = data.slice(i, i + 3)
    // @step join
    const [a = 0, b = 0, c = 0] = group // @note The last group may hold fewer than three bytes. Missing bytes count as zero for now.
    const n = (a << 16) | (b << 8) | c // @note Shift each byte to its place and combine: one 24-bit number.
    // @end
    // @step split
    const sextets = [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63] // @note Cut the 24 bits into four numbers from 0 to 63. & 63 keeps the lowest six bits.
    // @end
    // @step lookup
    const chars = sextets.map((s) => ALPHABET[s]).join("") // @note Each number picks one character of the alphabet.
    // @end
    // @step pad
    const kept = group.length + 1 // @note 1 byte holds 8 bits, which fill 2 characters. 2 bytes fill 3 characters. 3 bytes fill 4.
    out += chars.slice(0, kept) + "=".repeat(4 - kept) // @note The characters that only held filler zeros are replaced by =, so the length is always a multiple of 4.
    // @end
  }
  return out
}

// @step decode
// The bytes, or null when the text is not exactly what encode() could have written.
function decode(text: string): number[] | null {
  if (text.length % 4 !== 0) return null // @note Encoder output is always a multiple of 4 characters.
  const pads = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0 // @note Only the last one or two characters may be =.
  const body = text.slice(0, text.length - pads)
  const out: number[] = []
  for (let i = 0; i < body.length; i += 4) {
    const group = Array.from(body.slice(i, i + 4), (c) => ALPHABET.indexOf(c))
    if (group.includes(-1)) return null // @note A character outside the alphabet, or an = in the middle. Refuse, do not guess.
    const n = group.reduce((acc, v, k) => acc | (v << (18 - 6 * k)), 0) // @note Put the six-bit numbers side by side again.
    const count = Math.floor((group.length * 6) / 8) // @note 4 characters give 3 bytes, 3 give 2, 2 give 1.
    if (n & ((1 << (24 - 8 * count)) - 1)) return null // @note The bits beyond the last whole byte must be zero. Otherwise two different texts would decode to the same bytes.
    out.push(...[(n >> 16) & 255, (n >> 8) & 255, n & 255].slice(0, count))
  }
  return out
}
// @end

// @step check
const bytesOf = (s: string) => Array.from(new TextEncoder().encode(s))
for (const word of ["Hi Bob", "Hi B", "Hi"]) console.log(`${word} -> ${encode(bytesOf(word))}`)
const rfc: Record<string, string> = { "": "", f: "Zg==", fo: "Zm8=", foo: "Zm9v", foob: "Zm9vYg==", fooba: "Zm9vYmE=", foobar: "Zm9vYmFy" } // @note The test vectors from RFC 4648 section 10.
const ok = Object.entries(rfc).every(([k, v]) => encode(bytesOf(k)) === v && JSON.stringify(decode(v)) === JSON.stringify(bytesOf(k)))
console.log("rfc 4648 section 10 :", ok ? "ok" : "FAILED")
console.log("decode SGkgQm9i :", new TextDecoder().decode(new Uint8Array(decode("SGkgQm9i")!)))
for (const bad of ["SGk", "SG!g", "SGk=SGk=", "Zh=="]) console.log(`refused ${bad} :`, decode(bad) === null ? "yes" : "NO")
// @end
