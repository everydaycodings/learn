// Turn the 16-byte key into 11 round keys of 16 bytes.
// Work in 4-byte words: 44 of them, and every 4 words make one round key.
function keyExpansion(key: number[]): number[][] {
  const words: number[][] = []
  for (let i = 0; i < 4; i++) words.push(key.slice(4 * i, 4 * i + 4)) // the key itself is words 0 to 3
  let rcon = 1 // the round constant
  for (let i = 4; i < 44; i++) {
    let word = words[i - 1]
    if (i % 4 === 0) {
      word = [word[1], word[2], word[3], word[0]]
      word = word.map((b) => SBOX[b])
      word[0] ^= rcon
      rcon = xtime(rcon)
    }
    words.push(words[i - 4].map((b, j) => b ^ word[j]))
  }
  return Array.from({ length: 11 }, (_, r) => words.slice(4 * r, 4 * r + 4).flat())
}
