// Given to you: cbcDecrypt, encryptedRuns and decryptSubsample from the last exercises, and:
// Given to you: decryptBlock(block) undoes a toy cipher on one 16-byte block (it is not AES, but any fixed 16-byte-to-16-byte
// function is enough to see how the chain works), and xor(a, b) XORs two lists of bytes.
const TOY = Array.from({ length: 16 }, (_, i) => (i * 37 + 11) % 256)
function decryptBlock(block: number[]): number[] {
  return block.map((c, i) => (c - TOY[i] + 256) % 256)
}
const xor = (a: number[], b: number[]): number[] => a.map((x, i) => x ^ b[i])
function cbcDecrypt(data: number[], iv: number[]): number[] {
  const out: number[] = []
  let prev = iv
  for (let i = 0; i + 16 <= data.length; i += 16) {
    const block = data.slice(i, i + 16)
    out.push(...xor(decryptBlock(block), prev))
    prev = block
  }
  return out
}
function encryptedRuns(size: number, crypt: number, skip: number): number[][] {
  const blocks = Math.floor(size / 16)
  if (skip === 0) return blocks ? [[0, blocks * 16]] : []
  const out: number[][] = []
  for (let b = 0; b < blocks; b += crypt + skip) out.push([b * 16, Math.min(b + crypt, blocks) * 16])
  return out
}
function decryptSubsample(data: number[], crypt: number, skip: number, iv: number[]): number[] {
  const runs = encryptedRuns(data.length, crypt, skip)
  const joined = runs.flatMap(([a, b]) => data.slice(a, b))
  const plain = cbcDecrypt(joined, iv)
  const out = data.slice()
  let used = 0
  for (const [a, b] of runs) {
    for (let i = a; i < b; i++) out[i] = plain[used++]
  }
  return out
}
