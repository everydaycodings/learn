// Multiply two bytes as polynomials over 0 and 1 (adding is XOR), reducing by 0x1b whenever the doubled byte spills past 8 bits.
// Loop 8 times: if b's lowest bit is 1, XOR a into r. Then double a, reducing, and shift b right by one.
function gfMul(a: number, b: number): number {
  let r = 0
  // your loop here
  return r
}
