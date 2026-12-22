// Build the HkdfLabel: the wanted length in two bytes, then "tls13 " + label behind a length byte, then the context behind a length byte.
function hkdfLabel(label: string, context: number[], length: number): number[] {
  const full = Array.from(new TextEncoder().encode("tls13 " + label))
  return [length >> 8, length & 255, full.length, ...full, context.length, ...context]
}
