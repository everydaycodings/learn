import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hash: { term: "Hash function", definition: "A fixed public recipe that turns a message of any size into a short, fixed-size fingerprint. There is no key and no way back." },
  digest: { term: "Digest", definition: "The fingerprint a hash function gives back. SHA3-256 gives 256 bits, which is 32 bytes or 64 hex characters." },
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text and files are rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff, and 0x in front (0x61) marks a number as hex." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕ or ^. Compares two bits and gives 1 only if they differ. Applied to whole numbers it works bit by bit, and applying the same value twice gives the original back." },
  sponge: { term: "Sponge construction", definition: "A way to build a hash from one fixed scrambling function. A state is soaked with the message, stirred, and the digest is squeezed out of part of it." },
  state: { term: "State", definition: "The block of bits the sponge works on. In SHA-3 it is always 1,600 bits, laid out as 25 lanes of 64 bits." },
  lane: { term: "Lane", definition: "64 bits of the SHA-3 state, held as one 64-bit number. The state has 25 lanes in a 5 × 5 grid, and lane (x, y) is number x + 5y." },
  rate: { term: "Rate", definition: "The part of the state that the message is XORed into and the digest is read from. For SHA3-256 it is 1,088 bits (136 bytes)." },
  capacity: { term: "Capacity", definition: "The rest of the state. The message never touches it and the output never shows it. For SHA3-256 it is 512 bits. Its size sets the security." },
  permutation: { term: "Permutation", definition: "A scrambling function that can in principle be run backwards, because no two inputs give the same output. Keccak-f is the permutation inside SHA-3." },
  round: { term: "Round", definition: "One pass of the five steps theta, rho, pi, chi and iota over the whole state. Keccak-f[1600] runs 24 of them." },
  rotation: { term: "Rotation", definition: "Moving every bit of a number a few places to the left and bringing the bits that fall off the end back on the right. Written rotl here." },
  nonlinear: { term: "Non-linear", definition: "Not made only of XORs. If every step were an XOR of input bits, the whole function could be solved like a system of sums. AND is the usual non-linear ingredient." },
  domain: { term: "Domain separation", definition: "Adding different fixed bits to the end of the message for different uses, so that two functions built on the same machinery never give the same output for the same input." },
  xof: { term: "XOF", definition: "Extendable-output function: a hash whose output you can ask to be any length. SHAKE128 and SHAKE256 are XOFs." },
  avalanche: { term: "Avalanche effect", definition: "Changing one input bit changes about half of the output bits, whichever bit it was." },
  collision: { term: "Collision", definition: "Two different messages with the same digest. A good hash makes them too hard to find, not impossible to exist." },
  preimage: { term: "Preimage", definition: "A message that gives a chosen digest. Finding one for a digest you were handed is the one-way property." },
  lenext: { term: "Length extension", definition: "Continuing a hash from its digest: if the digest is the hash's whole inner state, anyone who knows it can hash more data after the message without knowing the message." },
  keccak: { term: "Keccak", definition: "The design by Bertoni, Daemen, Peeters and Van Assche that won the NIST competition and became SHA-3. SHA-3 is Keccak with a fixed padding and fixed sizes." },
}

const references: Reference[] = [
  { title: "FIPS 202: SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions (NIST, August 2015)", href: "https://csrc.nist.gov/pubs/fips/202/final", note: "The standard. Sections 3 and 4 define the five steps, section 5 the sponge and padding, table 4 the security strengths. NIST has announced it will update it." },
  { title: "NIST SP 800-185: SHA-3 Derived Functions (cSHAKE, KMAC, TupleHash, ParallelHash)", href: "https://csrc.nist.gov/pubs/sp/800/185/final", note: "Final since December 2016. A revision (800-185r1) had a public draft open for comment until 7 December 2026." },
  { title: "The Keccak reference, version 3.0, and the Keccak team's specification summary", href: "https://keccak.team/keccak_specs_summary.html", note: "By the designers. Sections 2.3 and 2.4 of the reference give the purpose of each step. The summary lists every instance with its rate and domain byte." },
  { title: "FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard (ML-KEM)", href: "https://csrc.nist.gov/pubs/fips/203/final", note: "Uses SHA3-256, SHA3-512, SHAKE128 and SHAKE256 inside the key exchange. FIPS 204 (ML-DSA) uses SHAKE in the same way." },
  { title: "Ethash, on ethereum.org", href: "https://ethereum.org/developers/docs/consensus-mechanisms/pow/mining/mining-algorithms/ethash/", note: "States that Ethereum's sha3 functions are the pre-standard variant, usually called Keccak-256, because the padding changed late in standardisation." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how SHA-3 soaks a message into part of a big state, stirs it, and squeezes out a fingerprint.",
    minutes: 12,
    learned: [
      "A sponge hash keeps a state of bits. The message is XORed into one part, the rate, and the whole state is stirred.",
      "The fingerprint is read out of the rate. The other part, the capacity, is never touched by the message and never shown.",
      "SHA-3 has a state of 1,600 bits. SHA3-256 uses 1,088 of them as rate and 512 as capacity.",
      "Change one letter of the message and about half of the 256 digest bits change.",
      "Our 16-bit toy sponge shows the shape and is not secure.",
    ],
    review: [
      {
        id: "which-part",
        question: "In a sponge hash, which part of the state does the message get XORed into?",
        options: ["The capacity", "The rate", "All of the state", "Neither: the message goes in a separate buffer"],
        answer: 1,
        why: "The message meets the rate only. The capacity is the part it never touches, and that is the part that stays hidden.",
      },
      {
        id: "capacity-size",
        question: "SHA3-256 has a state of 1,600 bits and a rate of 1,088 bits. How big is the capacity?",
        options: ["256 bits", "512 bits", "1,088 bits", "1,600 bits"],
        answer: 1,
        why: "The capacity is whatever the rate leaves: 1,600 − 1,088 = 512 bits. The digest itself is a different number, 256 bits.",
      },
      {
        id: "squeeze-from",
        question: "Where is the SHA3-256 digest read from?",
        options: ["The capacity", "The whole 1,600 bits", "The first 256 bits of the rate", "A separate counter"],
        answer: 2,
        why: "The squeeze reads from the rate, and 256 bits is less than the 1,088 available, so only the first 256 bits are shown.",
      },
      {
        id: "toy-secure",
        question: "Why is the 16-bit toy sponge not secure, even though it has the same shape as SHA-3?",
        options: ["It uses the wrong constants", "Its state has only 65,536 possible values, so anything about it can be found by trying them all", "It does not stir", "Sponges only work with 1,600 bits"],
        answer: 1,
        why: "Sixteen bits means 65,536 states, which a computer goes through at once. Size is what protects a real sponge.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the real state for abc through padding, the five steps of a round and all 24 rounds.",
    minutes: 14,
    learned: [
      "The state is 25 lanes of 64 bits. The message is padded with a domain byte (0x06 for SHA-3, 0x1f for SHAKE) and a closing 0x80, and 0x86 when they share a byte.",
      "A round has five steps. Theta spreads parities across columns, rho turns lanes, pi moves them, chi is the only non-linear step and iota adds a constant.",
      "Taking a step out breaks something measurable: no theta is slow to spread, no rho stops short, no chi is linear, no iota is symmetric.",
      "A SHA3-256 digest shows 256 of the 1,600 bits and the capacity is 512 hidden bits, so you cannot continue the hash from it.",
    ],
    review: [
      {
        id: "only-nonlinear",
        question: "Which of the five steps is the only one that is not made purely of XORs and moves?",
        options: ["Theta", "Rho", "Pi", "Chi"],
        answer: 3,
        why: "Chi uses an AND of two neighbours. The lab shows that without chi the whole permutation is linear and could be solved as a sum.",
      },
      {
        id: "shared-byte",
        question: "A 135-byte message is hashed with SHA3-256, whose block is 136 bytes. What is the one padding byte?",
        options: ["0x06", "0x80", "0x86", "0x00"],
        answer: 2,
        why: "One byte is left, so the domain bits and the closing bit share it: 0x06 OR 0x80 = 0x86.",
      },
      {
        id: "no-extension",
        question: "Why can nobody continue hashing from a SHA3-256 digest without knowing the message?",
        options: [
          "The digest is encrypted",
          "The digest shows 256 of the 1,600 state bits, and the 512-bit capacity is never output, so the state they would need is unknown",
          "SHA-3 adds a random number",
          "The padding is secret",
        ],
        answer: 1,
        why: "To continue, you must know the whole state. The digest gives 256 bits of it. The other 1,344 bits, 512 of them capacity, are hidden.",
      },
      {
        id: "iota-why",
        question: "What would be wrong with a Keccak-f that left out iota?",
        options: ["It would be slower", "Every round would be the same and symmetric, and the all-zero state would map to itself", "The output would be shorter", "It could not be run on 64-bit lanes"],
        answer: 1,
        why: "Iota is the only step that is different in each round. Without it the rounds are identical, turning every lane by one bit gives a matching result, and zero stays zero.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write SHA3-256 yourself, one tested function at a time, and match NIST's digest for abc.",
    minutes: 15,
    learned: [
      "You wrote a 64-bit rotation, theta, rho and pi, chi, a full round, the padding and the whole sponge.",
      "Your SHA3-256 matches the NIST digest for abc and for the empty message.",
      "The stir must run after every block, and the domain byte decides which function you built.",
      "Your own SHA-3 is for learning. Use a library.",
    ],
    review: [
      {
        id: "long-wrong",
        question: "Your SHA3-256 is right for abc but wrong for a 200-byte message. What is the most likely cause?",
        options: ["The round constants are wrong", "The state is not stirred after each block", "The rotation is wrong", "The domain byte is wrong"],
        answer: 1,
        why: "A short message is one block, so only the code a second block needs can be wrong. A wrong constant, rotation or domain byte would already break abc.",
      },
      {
        id: "keccak-result",
        question: "Your code prints 4e03657a... for abc. What did you build?",
        options: ["SHA3-256 with a bug in chi", "Keccak-256, because the domain byte is 0x01 instead of 0x06", "SHAKE128", "SHA-256"],
        answer: 1,
        why: "That digest is Keccak-256, the pre-standard version Ethereum uses. Only the first padding byte differs from SHA3-256.",
      },
      {
        id: "c-shift",
        question: "In C, what goes wrong with (x << n) | (x >> (64 - n)) when n is 0?",
        options: ["Nothing", "It shifts a 64-bit value by 64, which is undefined behaviour", "It returns 0", "It rotates the other way"],
        answer: 1,
        why: "Shifting by the full width is undefined in C. Handle n = 0 apart, or use a built-in rotate.",
      },
      {
        id: "lane-order",
        question: "Where does byte number 11 of a block go, in a state of 64-bit lanes?",
        options: ["Lane 0, shifted left by 88 bits", "Lane 1, shifted left by 24 bits", "Lane 11, with no shift", "Lane 2, shifted left by 8 bits"],
        answer: 1,
        why: "Byte i goes into lane i ÷ 8 (rounded down) and is shifted left by 8 × (i mod 8). For i = 11 that is lane 1, shifted left by 24 bits.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use SHA-3 and SHAKE from a library, choose between SHA-2 and SHA-3, and answer interview questions.",
    minutes: 14,
    learned: [
      "Use a library: SHA3-256 for a fixed digest, SHAKE for a digest of chosen length. A shorter SHAKE output is the start of a longer one.",
      "Ethereum's Keccak-256 is not SHA3-256: only the padding byte differs (0x01 against 0x06), so the same input gives different digests.",
      "SHA-2 is not broken and SHA-3 is a different design kept as an alternative. SHA-3 is fast but is still not a password hash.",
      "Hide too little of the state and a sponge breaks: the toy's hidden byte is found with 256 guesses.",
    ],
    review: [
      {
        id: "xof-prefix",
        question: "You compute SHAKE128 of the same input with 16 bytes of output and with 32 bytes of output. How do the two relate?",
        options: ["They are unrelated", "The 16-byte output is the first half of the 32-byte one", "The 32-byte one is the 16-byte one repeated", "SHAKE refuses a second length"],
        answer: 1,
        why: "The output length is not an input to the function. SHAKE just squeezes as many bytes as asked, so a short output is a prefix of a longer one. Do not use two lengths as two independent keys.",
      },
      {
        id: "keccak-eth",
        question: "A Solidity contract hashes the bytes of 'abc' and your Python hashlib.sha3_256 does not match. What is the likely reason?",
        options: ["Python is wrong", "Ethereum uses Keccak-256, which differs from SHA3-256 only in the padding byte", "Endianness", "A different state size"],
        answer: 1,
        why: "Both run the same permutation with the same rate and capacity. Keccak-256 pads with 0x01 and SHA3-256 with 0x06, so the digests differ.",
      },
      {
        id: "shake-short",
        question: "SHAKE128 with a 16-byte (128-bit) output has what collision strength?",
        options: ["128 bits", "64 bits", "16 bits", "256 bits"],
        answer: 1,
        why: "Per FIPS 202 table 4, collision strength is min(d/2, 128). With d = 128 that is 64 bits: the output is the limit, not the capacity.",
      },
      {
        id: "passwords",
        question: "Is SHA3-256 a good way to store passwords?",
        options: ["Yes, because it hides part of its state", "No, because it is fast, and a fast hash lets an attacker try billions of guesses", "Yes, if the digest is truncated", "Only for short passwords"],
        answer: 1,
        why: "Hiding state protects against continuing the hash, not against guessing. Passwords need a salt and a deliberately slow, memory-hard function.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["sha3", "shake"],
  exercises: ["rotl", "theta", "rho-pi", "chi", "round", "pad", "sha3"],
  levels,
  glossary,
  references,
}
