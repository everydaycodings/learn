// Turn four random bytes into a six-digit code: read them as one number (first byte most significant), keep it modulo 1,000,000, and pad with zeros to six digits.
function makeCode(b: number[]): string {
  return "000000" // not finished: combine the four bytes into one number, take it modulo 1000000, then pad to six digits
}
