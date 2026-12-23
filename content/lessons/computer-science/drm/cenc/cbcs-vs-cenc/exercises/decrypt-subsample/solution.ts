// Decrypt the protected bytes of ONE subsample with the cbcs pattern. Only the runs from encryptedRuns are encrypted; the rest, including a partial block
// at the end, is returned as it is. The CBC chain starts at iv and runs on through all the encrypted blocks of the subsample, as if they stood side by side.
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
