// Swap a key ID into the byte order PlayReady uses. The key ID is 32 hex digits (16 bytes). Reverse the first 4 bytes, then the next 2, then the next 2,
// and leave the last 8 bytes as they are. Return 32 hex digits.
function guidSwap(kid: string): string {
  const bytes = kid.match(/../g)! // two hex digits per byte
  const group = (from: number, to: number) => bytes.slice(from, to).reverse()
  const swapped = [...bytes] // not finished: which groups of bytes are written backwards? group(from, to) reverses one
  return swapped.join("")
}
