// ALPHABET is given to you. Decode Base64 text into a list of bytes.
// Return null, never a guess, when the text could not have come from an encoder:
//  - its length is not a multiple of 4
//  - a character is not in ALPHABET
//  - an = appears anywhere except as the last one or two characters
//  - the bits that are thrown away are not all zero
function base64Decode(text: string): number[] | null {
  if (text.length % 4 !== 0) return null
  const pads = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0
  const body = text.slice(0, text.length - pads)
  const out: number[] = []
  for (let i = 0; i < body.length; i += 4) {
    const group = Array.from(body.slice(i, i + 4), (c) => ALPHABET.indexOf(c))
    if (group.includes(-1)) return null // also catches an = in the middle
    const n = group.reduce((acc, v, k) => acc | (v << (18 - 6 * k)), 0)
    const bytes = [(n >> 16) & 255, (n >> 8) & 255, n & 255].slice(0, Math.floor((group.length * 6) / 8))
    if ((n & ((1 << (24 - 8 * bytes.length)) - 1)) !== 0) return null
    out.push(...bytes)
  }
  return out
}
