// Read the security level from a certificate body written as hex: byte 16 is "1" (hex 31) or "3" (hex 33). Return "L1", "L3" or "unknown".
function readLevel(certHex: string): string {
  const b = certHex.slice(32, 34)
  if (b === "31") return "L1"
  if (b === "33") return "L3"
  return "unknown"
}
