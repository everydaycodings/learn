// A key that knows its capsule
// Given to you: hkdf(secret, salt, info, length), utf8(text) and the list LABEL, which is utf8("toy-hybrid v1").
function deriveKey(shared: number, enc: number, pkR: number): number[] {
  return hkdf([shared], [], [...LABEL, enc, pkR], 16)
}
