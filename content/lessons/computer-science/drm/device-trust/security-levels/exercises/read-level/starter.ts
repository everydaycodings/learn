// Read the security level from a certificate body written as hex: byte 16 is "1" (hex 31) or "3" (hex 33). Return "L1", "L3" or "unknown".
function readLevel(certHex: string): string {
  return "unknown" // not finished: which two hex characters hold byte 16?
}
