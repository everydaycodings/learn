// Turn the 16-byte key into 11 round keys of 16 bytes.
// Work in 4-byte words: 44 of them, and every 4 words make one round key.
function keyExpansion(key: number[]): number[][] {
  const words: number[][] = []
  for (let i = 0; i < 4; i++) words.push(key.slice(4 * i, 4 * i + 4)) // the key itself is words 0 to 3
  let rcon = 1 // the round constant
  for (let i = 4; i < 44; i++) {
    let word = words[i - 1]
    if (i % 4 === 0) {
      // TODO: rotate word one byte left, push each byte through SBOX,
      // XOR rcon into word[0], then double rcon with xtime.
    }
    // TODO: words[i - 4] XOR word, byte by byte, goes on the end of words.
  }
  return Array.from({ length: 11 }, (_, r) => words.slice(4 * r, 4 * r + 4).flat()) // 4 words per round key
}
