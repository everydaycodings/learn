// Turn base32 text (RFC 4648: the letters A to Z, then 2 to 7) into bytes. Ignore case, spaces, dashes and = padding.
function base32Decode(text: string): number[] {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
  const clean = text.toUpperCase().replace(/[\s=-]/g, "")
  let bits = ""
  for (const ch of clean) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0")
  const out: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2))
  return out
}
