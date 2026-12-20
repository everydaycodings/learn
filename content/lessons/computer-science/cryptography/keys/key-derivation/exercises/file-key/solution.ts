// A fresh key for one file: HKDF over the main key, with the file's random salt, the label "file key v1" and 32 bytes out.
// Given to you: hkdf(secret, salt, info, length) and utf8(text).
function fileKey(mainKey: number[], fileSalt: number[]): number[] {
  return hkdf(mainKey, fileSalt, utf8("file key v1"), 32)
}
