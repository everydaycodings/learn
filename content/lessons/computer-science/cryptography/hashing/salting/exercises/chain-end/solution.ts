// A chain starts at a PIN, then repeats: hash the PIN, reduce the hash to a new PIN.
// It holds length PINs in all. Return the last one. sha256, utf8, toHex and reducePin are given.
function chainEnd(start: string, length: number): string {
  let pin = start
  for (let col = 0; col < length - 1; col++) pin = reducePin(toHex(sha256(utf8(pin))), col)
  return pin
}
