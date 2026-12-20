import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, images and keys are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applying the same XOR twice gives the original back." },
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked. It should look like random bytes." },
  key: { term: "Key", definition: "The secret number that locks and unlocks. ChaCha20 uses a 32-byte key. Everything else about the cipher is public." },
  streamcipher: { term: "Stream cipher", definition: "A cipher that makes a long row of random-looking bytes from a short key, and locks a message by XORing the two together, byte by byte." },
  keystream: { term: "Keystream", definition: "The long row of random-looking bytes a stream cipher makes. It is XORed with the message to lock it, and with the locked message to unlock it." },
  word: { term: "Word", definition: "Four bytes treated as one 32-bit number, written as eight hex digits. ChaCha20 works on words, not on single bytes." },
  state: { term: "State", definition: "The 16 words ChaCha20 is currently working on, laid out as a 4×4 grid: four constants, the key, a counter and a nonce." },
  wrap: { term: "Wrapping add", definition: "Addition that drops anything above 32 bits, like a clock that starts again after 12. It is the same as taking the remainder after dividing by 2³²." },
  rotate: { term: "Rotate", definition: "Move every bit of a word a few places to the left, and bring the bits that fall off the left end back in on the right. Nothing is lost." },
  quarterround: { term: "Quarter-round", definition: "The small mixing routine of ChaCha: four lines of add, XOR and rotate that stir four words together. A full round runs it four times." },
  littleendian: { term: "Little-endian", definition: "Writing a number with its smallest part first. The four bytes 00 01 02 03, read little-endian, make the word 03020100." },
  counter: { term: "Block counter", definition: "A number in the state that goes up by one for each 64 bytes of keystream. It makes block 1, block 2 and so on all different." },
  nonce: { term: "Nonce", definition: "A number used once. ChaCha20 uses 12 bytes, sent in the clear next to the ciphertext, and it must never repeat under the same key." },
  poly1305: { term: "Poly1305", definition: "A fast one-time authenticator by Daniel Bernstein. It turns a 32-byte one-time key and a message into a 16-byte tag, using arithmetic modulo 2¹³⁰ − 5." },
  tag: { term: "Tag", definition: "The 16 bytes Poly1305 adds to a message. Decryption fails unless the ciphertext, and any associated data, give exactly the same tag." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering. ChaCha20-Poly1305 is one, like AES-GCM." },
  xchacha: { term: "XChaCha20", definition: "ChaCha20 with a 24-byte nonce. The first 16 bytes of the nonce make a new key, so a random nonce is safe to use for every message." },
}

const references: Reference[] = [
  {
    title: "RFC 8439: ChaCha20 and Poly1305 for IETF Protocols",
    href: "https://www.rfc-editor.org/rfc/rfc8439",
    note: "The standard. Section 2.1.1 is the quarter-round example, 2.3.2 and 2.4.2 the block and encryption examples, and 2.8.2 the combined one.",
  },
  {
    title: "ChaCha, a variant of Salsa20, Daniel J. Bernstein (2008)",
    href: "https://cr.yp.to/chacha/chacha-20080128.pdf",
    note: "The designer's own description, and why ChaCha mixes more per round than Salsa20.",
  },
  {
    title: "Speeding up and strengthening HTTPS connections for Chrome on Android (Google Security Blog, 2014)",
    href: "https://security.googleblog.com/2014/04/speeding-up-and-strengthening-https.html",
    note: "Why Chrome on phones started using ChaCha20-Poly1305: it is fast without AES hardware.",
  },
  {
    title: "XChaCha: eXtended-nonce ChaCha and AEAD_XChaCha20_Poly1305 (Internet-Draft, expired, 2020)",
    href: "https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-xchacha-03",
    note: "Defines the 24-byte nonce variant and gives its test values. It never became an RFC, but libraries follow it.",
  },
  {
    title: "RFC 9846: TLS 1.3, section 9.1",
    href: "https://www.rfc-editor.org/rfc/rfc9846#section-9.1",
    note: "Which cipher suites a TLS 1.3 program must or should support. ChaCha20-Poly1305 is on the second list.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a short key can lock a long message with an endless list of random-looking bytes.",
    minutes: 12,
    learned: [
      "A stream cipher makes a long list of random-looking bytes, the keystream, from a short key.",
      "XOR with the keystream locks each byte of a message, and XOR with the same keystream unlocks it.",
      "Each message needs its own part of the list: the counter and the nonce choose which part.",
      "ChaCha20 makes the list from only three operations: add, rotate and XOR on 32-bit numbers.",
    ],
    review: [
      {
        id: "xor-twice",
        question: "You XOR a message byte with a keystream byte, then XOR the result with the same keystream byte. What do you get?",
        options: ["The keystream byte", "Zero", "The original message byte", "Another scrambled byte"],
        answer: 2,
        why: "XOR with the same value twice cancels out. That is why the same keystream both locks and unlocks.",
      },
      {
        id: "short-key",
        question: "How can a 32-byte key lock a message a million bytes long?",
        options: [
          "It is repeated over and over along the message",
          "The cipher makes a keystream of any length from the key, one 64-byte block after another",
          "The message is cut to 32 bytes first",
          "The key grows by one byte for each message byte",
        ],
        answer: 1,
        why: "Repeating the key would leave patterns. ChaCha20 makes a new block of 64 random-looking bytes for each value of the counter, so the list can be as long as you need.",
      },
      {
        id: "three-ops",
        question: "Which three operations is ChaCha20 built from?",
        options: ["Look-ups in a table, XOR and shifts", "Add, rotate and XOR", "Multiply, divide and add", "Square, add and rotate"],
        answer: 1,
        why: "Add, rotate and XOR on 32-bit numbers: ARX. There are no tables, which is part of why it is fast and hard to time.",
      },
      {
        id: "why-fresh",
        question: "Two different messages are locked with the same part of the keystream. What can a listener do?",
        options: [
          "Nothing, they do not know the key",
          "XOR the two locked messages, which cancels the keystream and leaves the two messages XORed together",
          "Unlock the first message only",
          "Make the cipher faster",
        ],
        answer: 1,
        why: "The keystream is the same in both, so it cancels. What is left is plaintext 1 XOR plaintext 2, with no key involved.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the 4×4 state through a quarter-round, a column and a diagonal round, and the final addition, with real numbers.",
    minutes: 14,
    learned: [
      "The state is 16 words in a 4×4 grid: four constants, eight key words, a counter and three nonce words.",
      "Words are read from bytes little-endian: the bytes 00 01 02 03 make the word 03020100.",
      "A quarter-round is four lines of add, XOR and rotate. A round runs it on four columns or four diagonals, and ten of each make 20 rounds.",
      "Columns alone never mix with each other, so diagonals are needed, and by round 3 one flipped bit has changed about half the output.",
      "The starting state is added back at the end, so the rounds cannot be run backwards to find the key.",
    ],
    review: [
      {
        id: "state-layout",
        question: "Where in the 4×4 state does the key sit?",
        options: ["Row 0", "Rows 1 and 2", "The last row", "Every word, mixed with the constants"],
        answer: 1,
        why: "Row 0 holds four fixed constants, rows 1 and 2 hold the eight key words, and the last row holds the counter and the nonce.",
      },
      {
        id: "little-endian",
        question: "The key bytes 00 01 02 03 are read little-endian into one word. Which word is it?",
        options: ["00010203", "03020100", "00030201", "01020300"],
        answer: 1,
        why: "Little-endian puts the first byte in the lowest place, so the word is 03 02 01 00 written from the top.",
      },
      {
        id: "why-diagonals",
        question: "Why does ChaCha20 alternate column rounds with diagonal rounds?",
        options: [
          "Diagonal rounds are faster",
          "A column round only mixes inside each column, so the columns would never meet",
          "The standard needs an even number of rounds",
          "Diagonals use a different key",
        ],
        answer: 1,
        why: "Each quarter-round touches four words in one column. A diagonal takes one word from each column, so the next round brings them together.",
      },
      {
        id: "final-add",
        question: "What does the final addition of the starting state protect against?",
        options: [
          "A listener running the rounds backwards from the keystream to recover the key",
          "Overflow in the counter",
          "Messages that are not a multiple of 64 bytes",
          "A nonce being reused",
        ],
        answer: 0,
        why: "Every step of a round can be undone. Without the addition, the 64 bytes would be the state after the rounds, and anyone who knows them can undo it. With it, they cannot, because they do not know the starting state.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write ChaCha20 yourself, one tested function at a time, and match the standard's keystream and ciphertext.",
    minutes: 15,
    learned: [
      "You wrote the 32-bit rotation, the quarter-round, the starting state, one block, and the encryption.",
      "You matched the standard's keystream block and its encryption example.",
      "The usual slips are a signed result in TypeScript, a big-endian read, a missing diagonal round and a counter that never goes up.",
      "Your own ChaCha20 is for learning. It hides a message, but does not detect tampering, and it is not hardened.",
    ],
    review: [
      {
        id: "signed",
        question: "Your rotl32 in TypeScript sometimes returns a negative number. What is missing?",
        options: ["A bigger shift", ">>> 0 at the end, to make the result an unsigned 32-bit number", "A second rotation", "A modulo by 255"],
        answer: 1,
        why: "TypeScript's bit operators work on signed 32-bit numbers. >>> 0 turns the result back into an unsigned one, so it matches the words in the standard.",
      },
      {
        id: "second-block",
        question: "The first 64 bytes of your ciphertext are right, and the next 64 are wrong. Most likely cause?",
        options: ["The quarter-round rotates by the wrong amount", "The counter does not go up for the second block", "The key is too short", "The nonce is big-endian"],
        answer: 1,
        why: "A wrong rotation would break the first block too. The second block needs the counter raised by one, or it repeats the first block's keystream.",
      },
      {
        id: "wrap-add",
        question: "Why is a plain a + b not enough inside a quarter-round?",
        options: [
          "Because it is too slow",
          "Because the sum can pass 32 bits, and ChaCha adds modulo 2³² so it must wrap",
          "Because a and b are bytes",
          "Because it must be XOR",
        ],
        answer: 1,
        why: "Two 32-bit words can add to a 33-bit number. The cipher is defined with the extra bit dropped, so in TypeScript you write (a + b) >>> 0 and in Python (a + b) & 0xFFFFFFFF.",
      },
      {
        id: "ship-own",
        question: "Your ChaCha20 matches the standard. Why should you still not ship it?",
        options: [
          "Python and TypeScript are too slow",
          "It gives no tamper detection, leaves nonce handling to you, and has not been hardened or reviewed like a library",
          "The standard forbids it",
          "The output would not be random",
        ],
        answer: 1,
        why: "A matching test vector only proves the arithmetic. Real libraries add authentication, constant-time code and years of review.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use ChaCha20-Poly1305 safely in real code, break your own cipher, and answer common interview questions.",
    minutes: 14,
    learned: [
      "Use a library's ChaCha20-Poly1305 with a fresh nonce for every message, and treat a failed tag as a hard error.",
      "Poly1305 adds a 16-byte tag from a one-time key taken from block 0 of the keystream.",
      "Reusing a nonce lets anyone XOR two ciphertexts and cancel the keystream.",
      "Fewer rounds and no final addition are both real weaknesses, which is why the cipher has them.",
      "XChaCha20 takes a 24-byte nonce, so it can be random. Pick AES-GCM when the hardware helps and ChaCha20-Poly1305 when it does not.",
    ],
    review: [
      {
        id: "nonce-reuse",
        question: "You lock two messages with ChaCha20-Poly1305 under one key and one nonce. What is the worst result?",
        options: [
          "Nothing, a nonce is public",
          "The second message is slower to decrypt",
          "Anyone can XOR the two ciphertexts to cancel the keystream, and the one-time authentication key repeats too",
          "The tag is longer",
        ],
        answer: 2,
        why: "The keystream and the Poly1305 key both depend only on the key and the nonce. Reusing the pair repeats them.",
      },
      {
        id: "tag-fails",
        question: "Decryption reports that the tag does not match. What do you do?",
        options: ["Use the plaintext anyway", "Try again with another nonce", "Discard everything and report an error", "Ignore the associated data and retry"],
        answer: 2,
        why: "Something changed: ciphertext, tag, nonce or associated data. Any plaintext you released would be chosen by the attacker.",
      },
      {
        id: "xchacha-why",
        question: "What does XChaCha20 change, and why does it help?",
        options: [
          "It uses 40 rounds, so it is safer",
          "It has a 24-byte nonce whose first 16 bytes make a fresh key, so random nonces are safe",
          "It drops the tag",
          "It uses a 64-byte key",
        ],
        answer: 1,
        why: "With a 12-byte random nonce you must watch how many messages you send. With a 24-byte nonce collisions stay out of reach.",
      },
      {
        id: "which-cipher",
        question: "A phone with no AES instructions must encrypt a lot of data. Which fits best, and why?",
        options: [
          "AES-GCM, because it is always faster",
          "ChaCha20-Poly1305, because add, rotate and XOR are fast in plain software and need no tables",
          "Neither: it needs a hardware chip",
          "ECB mode, because it is the simplest",
        ],
        answer: 1,
        why: "Software AES needs table look-ups that are slow and can leak through timing. ChaCha20 does not have that problem. With AES hardware, AES-GCM is often faster.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["chacha", "chachapoly"],
  exercises: ["rotl32", "quarter-round", "chacha-state", "chacha-block", "chacha-encrypt", "nonce-reuse"],
  levels,
  glossary,
  references,
}
