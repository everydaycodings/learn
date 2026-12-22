// Build the HkdfLabel: the wanted length in two bytes, then "tls13 " + label behind a length byte, then the context behind a length byte.
function hkdfLabel(label: string, context: number[], length: number): number[] {
  // not finished: what follows the two length bytes? The text "tls13 " + label (behind its own length byte), then the context (behind its own length byte).
  return [length >> 8, length & 255]
}
