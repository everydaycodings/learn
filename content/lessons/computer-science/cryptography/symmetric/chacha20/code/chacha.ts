// ChaCha20 written out in full, following RFC 8439. Node built-ins only.

// @step rotate
function rotl(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0 // @note Shift left n places, then bring the bits that fell off the left end back in on the right. >>> 0 turns the result back into an unsigned 32-bit number.
}
// @end

// @step quarter
function quarterRound(s: number[], a: number, b: number, c: number, d: number): void { // @note Mixes four of the sixteen state words, in place. a, b, c and d are positions in the array.
  s[a] = (s[a] + s[b]) >>> 0 // @note Add, and wrap at 32 bits.
  s[d] = rotl(s[d] ^ s[a], 16) // @note XOR the sum into d, then rotate d left by 16.
  s[c] = (s[c] + s[d]) >>> 0
  s[b] = rotl(s[b] ^ s[c], 12)
  s[a] = (s[a] + s[b]) >>> 0
  s[d] = rotl(s[d] ^ s[a], 8)
  s[c] = (s[c] + s[d]) >>> 0
  s[b] = rotl(s[b] ^ s[c], 7) // @note Four lines, three operations each: twelve in all. The rotations are 16, 12, 8 and 7.
}
// @end

// @step state
function le32(b: number[], i: number): number { // @note Little-endian: the first byte is the lowest part of the word, the fourth is the highest.
  return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0
}

function makeState(key: number[], counter: number, nonce: number[]): number[] {
  const s = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574] // @note Row 0: four fixed constants. They spell "expand 32-byte k" in ASCII.
  for (let i = 0; i < 8; i++) s.push(le32(key, 4 * i)) // @note Rows 1 and 2: the 32-byte key as eight words.
  s.push(counter) // @note Word 12: the block counter, which goes up by one for each 64 bytes of message.
  for (let i = 0; i < 3; i++) s.push(le32(nonce, 4 * i)) // @note Words 13 to 15: the 12-byte nonce as three words.
  return s
}
// @end

const COLUMNS = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]]
const DIAGONALS = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]]

function block(key: number[], counter: number, nonce: number[]): number[] {
  const start = makeState(key, counter, nonce)
  let x = start.slice()
  // @step rounds
  for (let i = 0; i < 10; i++) { // @note Ten double rounds are twenty rounds.
    for (const [a, b, c, d] of COLUMNS) quarterRound(x, a, b, c, d) // @note A column round: one quarter-round down each of the four columns.
    for (const [a, b, c, d] of DIAGONALS) quarterRound(x, a, b, c, d) // @note A diagonal round: the same quarter-round along four diagonals, so columns get mixed with each other.
  }
  // @end
  // @step add
  x = x.map((w, i) => (w + start[i]) >>> 0) // @note Add the starting state back in, word by word. Without this the rounds could be run backwards from the output.
  // @end
  // @step serialize
  const out: number[] = []
  for (const w of x) out.push(w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255) // @note Each word becomes four bytes, lowest byte first.
  return out // @note 64 bytes of keystream.
  // @end
}

// @step encrypt
function chacha20(key: number[], counter: number, nonce: number[], data: number[]): number[] {
  const out: number[] = []
  for (let i = 0; i < data.length; i += 64) { // @note The message is cut into pieces of 64 bytes.
    const stream = block(key, counter + i / 64, nonce) // @note A new counter value for each piece gives a new block of keystream.
    data.slice(i, i + 64).forEach((d, j) => out.push(d ^ stream[j])) // @note XOR hides the message. XOR with the same keystream again gives it back.
  }
  return out
}
// @end

// @step run
const hex = (b: number[]) => Buffer.from(b).toString("hex")
const key = Array.from({ length: 32 }, (_, i) => i)
const q = [0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567]
quarterRound(q, 0, 1, 2, 3)
console.log("quarter-round:", q.map((w) => w.toString(16).padStart(8, "0")).join(" "))
const nonce = [...Buffer.from("000000000000004a00000000", "hex")]
console.log("block 1:", hex(block(key, 1, nonce)))
const message = [...Buffer.from("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")]
const sealed = chacha20(key, 1, nonce, message)
console.log("ciphertext:", hex(sealed))
console.log("decrypted:", Buffer.from(chacha20(key, 1, nonce, sealed)).toString())
// @end
