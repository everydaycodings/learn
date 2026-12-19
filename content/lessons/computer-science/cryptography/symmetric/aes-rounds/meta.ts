import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, images and keys are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applied to two bytes it works bit by bit, and applying the same byte twice gives the original back." },
  key: { term: "Key", definition: "The secret number that locks and unlocks. AES-128 uses a 16-byte key. Everything else about the cipher is public." },
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked. It should look like random bytes." },
  cipher: { term: "Cipher", definition: "A fixed, public recipe for scrambling data with a key, and for undoing it with the same key." },
  block: { term: "Block", definition: "The fixed-size piece a block cipher works on. For AES it is always 16 bytes (128 bits)." },
  mode: { term: "Mode of operation", definition: "The rule for using a block cipher on a message longer than one block, for example CBC, CTR or GCM. The next lesson covers them." },
  state: { term: "State", definition: "The 16 bytes AES is currently working on, arranged as a 4×4 grid filled column by column. Every round step reads and rewrites it." },
  sbox: { term: "S-box", definition: "A fixed 256-entry lookup table that replaces each byte with another. It is the only non-linear step in AES, and it is built from the multiplicative inverse in GF(2⁸) followed by a fixed bit-mixing map." },
  gf256: { term: "GF(2⁸)", definition: "A field of 256 elements where a byte is a polynomial of degree 7 or less with 0/1 coefficients. Addition is XOR; multiplication is polynomial multiplication reduced by x⁸ + x⁴ + x³ + x + 1." },
  roundkey: { term: "Round key", definition: "A 16-byte slice of the expanded key, XORed into the state once per round. Eleven of them are derived from the 16-byte AES-128 key." },
  rcon: { term: "Rcon", definition: "The round constant: 01, 02, 04, 08, 10, 20, 40, 80, 1B, 36. Each is XORed into the first byte of a key-schedule word so the round keys differ even for a weak key like all zeros." },
  confusion: { term: "Confusion", definition: "Making the relationship between key and ciphertext too tangled to untangle. In AES, the S-box provides it." },
  diffusion: { term: "Diffusion", definition: "Spreading each input bit's influence over many output bits. In AES, ShiftRows and MixColumns provide it." },
  word: { term: "Word", definition: "Four bytes treated as a unit. The AES-128 key schedule produces 44 words, which are grouped into 11 round keys." },
  nonce: { term: "Nonce", definition: "A number used once. For AES-GCM it is 12 bytes, public, stored next to the ciphertext, and must never repeat under the same key." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering. Decryption fails unless both the ciphertext and any associated data are exactly what was sealed. AES-GCM is the usual choice." },
}

const references: Reference[] = [
  {
    title: "FIPS 197: Advanced Encryption Standard (AES), updated 2023",
    href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.197-upd1.pdf",
    note: "The standard itself. Section 5 defines the cipher, section 5.2 the key expansion, Appendix B a worked example.",
  },
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "The specification for AES-GCM, including the rules on nonces and the 2^32 limit for random ones.",
  },
  {
    title: "The Design of Rijndael, Joan Daemen and Vincent Rijmen (Springer, 2nd edition, 2020)",
    href: "https://link.springer.com/book/10.1007/978-3-662-60769-5",
    note: "Written by the designers. Explains why each step is shaped the way it is.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain in plain words how a message is locked, and why AES scrambles instead of only mixing in a key.",
    minutes: 12,
    learned: [
      "Encryption locks a message with a key. The recipe is public, and only the key is secret.",
      "A byte is a number from 0 to 255, and hex writes each byte as two characters.",
      "XOR with a key locks a byte, and the same XOR unlocks it, but XOR alone is far too weak.",
      "AES takes 16 bytes and a key and gives 16 bytes, and one flipped input bit changes about half the output.",
      "Each round of AES has four steps: swap bytes, slide rows, blend columns, mix in the key.",
    ],
    review: [
      {
        id: "public-recipe",
        question: "AES publishes every one of its steps. Why is that not a weakness?",
        options: [
          "Attackers cannot understand the steps anyway",
          "Anyone can inspect the recipe for flaws, and security rests on the key alone",
          "The steps change for every message",
          "Only the first step is public",
        ],
        answer: 1,
        why: "A secret recipe can leak, and nobody can test it. A public recipe is attacked by experts for years, so trust rests on one small secret that can be replaced: the key.",
      },
      {
        id: "xor-twice",
        question: "You XOR a byte with a key byte, then XOR the result with the same key byte. What do you get?",
        options: ["The key byte", "Zero", "The original byte", "Another scrambled byte"],
        answer: 2,
        why: "XOR with the same value twice cancels out. That is why one key can both lock and unlock.",
      },
      {
        id: "xor-weak",
        question: "Why is locking every letter with the same XOR key byte too weak?",
        options: [
          "XOR is slow on large messages",
          "Equal letters give equal locked bytes, and one known letter reveals the key",
          "The key byte is too short to type",
          "XOR cannot be undone",
        ],
        answer: 1,
        why: "Patterns in the message show straight through, and one known letter plus its locked byte gives the key with a single XOR.",
      },
      {
        id: "avalanche",
        question: "You flip one bit of the 128-bit input to AES. About how many of the 128 output bits change?",
        options: ["About 64, half of them", "Exactly one", "None, because the key is secret", "All 128, every time"],
        answer: 0,
        why: "Every output bit behaves like a fair coin flip that depends on the change, so about half flip. This is the avalanche effect.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one byte through a full AES round and the key schedule, with the real numbers.",
    minutes: 14,
    learned: [
      "The 16 bytes sit in a 4×4 grid, the state, filled column by column.",
      "SubBytes renames bytes, ShiftRows moves them, MixColumns blends a column, AddRoundKey mixes in the key.",
      "Only AddRoundKey uses the secret. The other three steps are public and the same for every key.",
      "The 16-byte key is stretched into eleven round keys, and the last round skips MixColumns.",
    ],
    review: [
      {
        id: "only-key-step",
        question: "Which step of a round is the only one that uses the secret key?",
        options: ["SubBytes", "ShiftRows", "MixColumns", "AddRoundKey"],
        answer: 3,
        why: "The other three are fixed and public. AddRoundKey XORs in a slice of the expanded key.",
      },
      {
        id: "shiftrows-need",
        question: "What would go wrong if ShiftRows were removed?",
        options: [
          "Decryption would be impossible",
          "The key schedule would break",
          "Columns would never mix with each other, so a change stays in its own column",
          "The S-box would stop working",
        ],
        answer: 2,
        why: "MixColumns only blends within a column. Without ShiftRows, a flipped bit in column 0 can never leave column 0, so at most 32 of the 128 output bits can change.",
      },
      {
        id: "last-round",
        question: "Why does the last round skip MixColumns?",
        options: [
          "It would make the cipher weaker",
          "It adds nothing, because it has no key and an attacker can undo it after removing the last round key",
          "AddRoundKey already does its job",
          "There are only nine of them",
        ],
        answer: 1,
        why: "MixColumns is fixed and invertible. Only the final key mix follows it, so it protects nothing in the last round.",
      },
      {
        id: "round-keys",
        question: "How many round keys does AES-128 use, and why that many?",
        options: [
          "10, one per round",
          "11, one before the first round and one at the end of each of the ten rounds",
          "16, one per byte of the key",
          "1, the key is reused",
        ],
        answer: 1,
        why: "Round 0 is a lone AddRoundKey, then each of the ten rounds ends with one. That is 1 + 10 = 11 round keys, built from the 16-byte key by the key schedule.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write all of AES-128 yourself, one tested function at a time, and get the standard's ciphertext.",
    minutes: 15,
    learned: [
      "You wrote XOR of blocks, SubBytes, ShiftRows, xtime, one MixColumns column and the key schedule.",
      "You joined them into a full AES-128 block encryption that matches the standard's test vector.",
      "The state must be filled column by column, and the last round must skip MixColumns.",
      "Your own AES is for learning. Never ship it.",
    ],
    review: [
      {
        id: "first-step-wrong",
        question: "Your output is wrong at the very first step. What do you check first?",
        options: [
          "That the state is filled column by column, not row by row",
          "That you used ten rounds",
          "That the S-box has 256 entries",
          "That the key is hex",
        ],
        answer: 0,
        why: "Most beginner bugs are a transposed state. The standard fills the grid down each column first.",
      },
      {
        id: "xtime-top-bit",
        question: "What does xtime(0x80) return?",
        options: ["0x00", "0x1b", "0x100", "0x80"],
        answer: 1,
        why: "Shifting left drops the top bit, leaving 0x00, and because a bit fell off you XOR with 0x1b. So the answer is 0x1b.",
      },
      {
        id: "round-ten",
        question: "Rounds 1 to 9 match the standard but the final ciphertext is wrong. Most likely cause?",
        options: [
          "The S-box is wrong",
          "The first AddRoundKey was skipped",
          "Round 10 still runs MixColumns",
          "The plaintext is too short",
        ],
        answer: 2,
        why: "A wrong S-box or a skipped first key mix would break everything from round 1. Only the last round skips MixColumns.",
      },
      {
        id: "ship-own",
        question: "Your AES passes the standard's test vector. Why should you still not ship it?",
        options: [
          "It will be too slow to run at all",
          "A passing test vector proves the maths, but not that it resists side channels, picks a safe mode or detects tampering",
          "Test vectors are not trusted",
          "Python cannot run AES",
        ],
        answer: 1,
        why: "Correct output is the easy part. Real libraries add constant-time code, safe modes and authentication, and they have been reviewed for years.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Encrypt data safely with AES-GCM in real code, and answer common AES interview questions.",
    minutes: 14,
    learned: [
      "Use a vetted library and AES-GCM, with a fresh random 12-byte nonce for every message.",
      "Store the nonce and tag next to the ciphertext, and treat a failed decryption as a feature.",
      "Reusing a nonce under one key leaks the XOR of both messages and lets attackers forge messages.",
      "Remove any one step from AES and the avalanche collapses, which is why every step is there.",
    ],
    review: [
      {
        id: "nonce-reuse",
        question: "You encrypt two messages with the same AES-GCM key and nonce. What is the worst consequence?",
        options: [
          "Nothing, the nonce is public",
          "Decryption becomes slower",
          "An attacker can XOR the ciphertexts to learn about both plaintexts, and forge messages",
          "The second message fails to encrypt",
        ],
        answer: 2,
        why: "The nonce keeps the keystream fresh. Reuse means one keystream hides both messages, so their XOR leaks, and the secret used for tags leaks too.",
      },
      {
        id: "ecb-penguin",
        question: "Why is ECB mode (each block encrypted on its own) unsafe?",
        options: [
          "It is much too slow",
          "Equal plaintext blocks give equal ciphertext blocks, so patterns survive",
          "It needs a longer key",
          "It cannot be decrypted",
        ],
        answer: 1,
        why: "The cipher is deterministic. Same block and same key mean same output, so the structure of an image or a file shows through.",
      },
      {
        id: "tag-fails",
        question: "AES-GCM decryption fails its tag check. What should your code do?",
        options: [
          "Use the output anyway, it is probably fine",
          "Retry with a different nonce",
          "Discard everything and report an error",
          "Decrypt again and compare",
        ],
        answer: 2,
        why: "A failed tag means the ciphertext, nonce or associated data changed. Any plaintext released would be attacker-influenced.",
      },
      {
        id: "where-keys",
        question: "Where should an AES key live in a production service?",
        options: [
          "In the source repository, so every server has it",
          "In a log line for debugging",
          "In a secrets manager, loaded at start-up and rotated",
          "Derived from the current timestamp",
        ],
        answer: 2,
        why: "Keys must come from a secure random generator and be stored where only the service can read them. Code, logs and guessable values leak.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["aes", "gcm"],
  exercises: ["xor-blocks", "sub-bytes", "shift-rows", "xtime", "mix-column", "key-expansion", "encrypt"],
  levels,
  glossary,
  references,
}
