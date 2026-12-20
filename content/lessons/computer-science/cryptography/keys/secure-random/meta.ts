import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Keys, tokens and random output are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  hash: { term: "Hash", definition: "A function that turns any input into a fixed-size fingerprint, such as the 32 bytes SHA-256 gives. The same input always gives the same fingerprint." },
  hmac: { term: "HMAC", definition: "A keyed hash: a fingerprint of a message that only someone holding the key can make. HMAC-SHA-256 gives 32 bytes." },
  chacha20: { term: "ChaCha20", definition: "A stream cipher. From a 32-byte key it makes as long a stream of bytes as you ask for, and the stream looks random to anyone without the key." },
  seed: { term: "Seed", definition: "The starting value of a generator. The same seed always gives the same sequence, so the seed has to be secret and hard to guess." },
  state: { term: "State", definition: "What a generator remembers between outputs. Whoever knows the whole state can compute every later output." },
  entropy: { term: "Entropy", definition: "How unpredictable a value is, counted in bits. A choice among 2 equally likely options carries 1 bit, among 8 carries 3 bits, among n carries log2(n) bits." },
  prng: { term: "PRNG", definition: "Pseudorandom number generator: a rule that stretches a small seed into many numbers that look random. It is fine for games and simulations." },
  csprng: { term: "CSPRNG", definition: "Cryptographically secure pseudorandom number generator: a PRNG whose output nobody can predict without its state, even after seeing a lot of it." },
  drbg: { term: "DRBG", definition: "Deterministic random bit generator, the name NIST SP 800-90A gives to a CSPRNG with a defined seed, generate and reseed interface. HMAC-DRBG is one of them." },
  modulo: { term: "Modulo", definition: "a mod n is the remainder after dividing a by n. 14 mod 12 is 2." },
  bias: { term: "Modulo bias", definition: "When a range does not divide evenly, taking a remainder makes some answers likelier than others. A byte mod 6 favours 1 to 4 over 5 and 6." },
  rejection: { term: "Rejection sampling", definition: "Throwing away the draws that would cause bias, and drawing again. For a die, throw away bytes of 252 or more." },
  token: { term: "Token", definition: "A random value handed to someone as proof, such as the secret link in a password-reset email. Whoever holds it can use it." },
  nonce: { term: "Nonce", definition: "A number used once. Here it is extra input mixed in at seeding, so two generators fed the same entropy still differ." },
}

const references: Reference[] = [
  {
    title: "NIST SP 800-90A Rev. 1: Recommendation for Random Number Generation Using Deterministic Random Bit Generators",
    href: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-90Ar1.pdf",
    note: "Section 10.1.2 defines HMAC-DRBG, which this lesson implements. Section 8.8 defines backtracking and prediction resistance. A Rev. 2 draft exists.",
  },
  {
    title: "NIST CAVP: DRBG test vectors (HMAC_DRBG.rsp, SHA-256, no reseed)",
    href: "https://csrc.nist.gov/projects/cryptographic-algorithm-validation-program/random-number-generators",
    note: "The published seeds and outputs the listing is checked against: COUNT 0, with the second generate call compared.",
  },
  {
    title: "Linux kernel drivers/char/random.c",
    href: "https://github.com/torvalds/linux/blob/master/drivers/char/random.c",
    note: "The generator behind getrandom. The header comment and the fast key erasure, extract_entropy and add_vmfork_randomness functions describe what level 2 says.",
  },
  {
    title: "getrandom(2) and random(7), Linux man-pages",
    href: "https://man7.org/linux/man-pages/man2/getrandom.2.html",
    note: "What getrandom promises, how it differs from /dev/random, and how it behaves before the generator is ready.",
  },
  {
    title: "Debian Security Advisory DSA-1571-1: openssl, predictable random number generator (13 May 2008)",
    href: "https://lists.debian.org/debian-security-announce/2008/msg00152.html",
    note: "The advisory for the Debian change that made OpenSSL keys guessable. The Debian wiki page SSLkeys explains the process-ID limit.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say why a generator that looks random can still be guessed, and why keys must come from the operating system.",
    minutes: 11,
    learned: [
      "Looking random is not the same as being unguessable.",
      "A simple generator keeps a number, its state, and computes the next from it, so one output gives away all that follow.",
      "A key, a reset token or a nonce is only as hard to guess as the randomness it came from.",
      "Take that randomness from the operating system's secure generator, never from a rule you could write on paper.",
    ],
    review: [
      {
        id: "looks-random",
        question: "A generator's output passes every test for looking random. Does that make it safe for keys?",
        options: ["Yes, random looking is random", "No, an attacker may still be able to compute the next output from the state", "Yes, if it has a long period", "No, because random numbers are never safe"],
        answer: 1,
        why: "Our toy gives numbers that look scattered, and one of them gives away the rest. Safe means nobody can predict the next value, not that the values look mixed up.",
      },
      {
        id: "state-out",
        question: "The toy generator shows you 70. What does an attacker who knows its rule need to find the next number?",
        options: ["The seed it started with", "Nothing more: 70 is the state, so the next number is (21 × 70 + 7) mod 100 = 77", "All the earlier numbers", "A guess, 1 in 100"],
        answer: 1,
        why: "For this generator the number shown is the whole state. One output is enough to run it forward.",
      },
      {
        id: "key-source",
        question: "Where should a secret key's randomness come from?",
        options: ["A fixed-looking number you type in", "The clock", "The operating system's secure generator", "Any function that returns different numbers each call"],
        answer: 2,
        why: "The operating system gathers unpredictable events and is built so that its output cannot be predicted. The clock and typed numbers can be guessed.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Count guesses in bits, see why a clock seed fails, follow how an operating system makes unpredictable bytes, and remove modulo bias.",
    minutes: 14,
    learned: [
      "A generator has a seed, a state and an output. If the seed is guessable, everything is.",
      "Entropy counts guesses in bits: n equally likely choices carry log2(n) bits. A clock seed from one day has about 16.4 bits.",
      "A secure generator hashes unpredictable events into a pool, stretches a key with a stream cipher, replaces the key after each use and takes in fresh events.",
      "Replacing the state protects old outputs. Fresh entropy repairs the future.",
      "Byte mod 6 favours some faces. Throw away bytes of 252 or more and draw again.",
    ],
    review: [
      {
        id: "seconds-day",
        question: "A generator is seeded with the time in seconds, and you know the day. How many seeds must you try at most?",
        options: ["24", "1,440", "86,400", "About 10^38"],
        answer: 2,
        why: "A day has 24 × 60 × 60 = 86,400 seconds. That is about 16.4 bits of entropy, a task for a laptop in a fraction of a second.",
      },
      {
        id: "bits-add",
        question: "Each extra bit of entropy does what to the number of guesses an attacker needs?",
        options: ["Adds one", "Doubles it", "Squares it", "Nothing"],
        answer: 1,
        why: "n bits mean 2^n possibilities, so one more bit doubles them. That is why 128 bits is out of reach and 17 is not.",
      },
      {
        id: "erase-protects",
        question: "A secure generator replaces its key after every request. What does that protect?",
        options: ["Future outputs", "Outputs already handed out, if the state is stolen later", "Nothing: it only saves memory", "The seed from being reused"],
        answer: 1,
        why: "The old key is gone from the state, so a thief cannot recompute earlier output. This is backtracking resistance. Fresh entropy added later is what protects the future.",
      },
      {
        id: "mod-bias",
        question: "You make a die from a random byte with byte mod 6 + 1. Which statement is true?",
        options: ["All faces are equally likely", "Faces 1 to 4 each have 43 byte values and faces 5 and 6 have 42, so 1 to 4 are slightly likelier", "Face 6 is likelier", "It is fair if the byte is secure"],
        answer: 1,
        why: "256 is 6 × 42 + 4, so four faces get one extra byte value. The generator can be perfect and the die still biased.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the toy, the counting, a fair die and the core step of a real generator, then read a full HMAC-DRBG.",
    minutes: 15,
    learned: [
      "You wrote one step of the toy generator, and used it to predict its next outputs.",
      "You counted bits of entropy, counted modulo bias exactly and removed it by rejection.",
      "You wrote the core of HMAC-DRBG: output a block, then replace the key and value.",
      "A full HMAC-DRBG matches NIST's published test output. It is for learning, never for real use.",
    ],
    review: [
      {
        id: "reject-limit",
        question: "Why does the fair die throw away bytes 252 to 255 and not just 255?",
        options: ["It is faster", "252 is the largest multiple of 6 that fits, so bytes 0 to 251 split evenly into six faces of 42", "Because 252 is prime", "To make the die harder to predict"],
        answer: 1,
        why: "Any leftover byte values would give some faces one more chance than others. Only a whole number of rounds of six is fair.",
      },
      {
        id: "replace-both",
        question: "In one generate step, the new value must be made with which key?",
        options: ["The old key", "The new key, made first", "Neither, V is random", "The seed"],
        answer: 1,
        why: "The state is replaced as a pair. The new key is made from the old state and the output, and the new value is HMAC(new key, output).",
      },
      {
        id: "pass-vector",
        question: "Your generator matches NIST's test output. What does that show?",
        options: ["It is safe to use for keys", "It computes the same function the standard defines, nothing about how it is seeded or used", "It resists timing attacks", "Its seed is random"],
        answer: 1,
        why: "A test vector checks the arithmetic. It says nothing about where the seed came from, and a perfect generator with a guessable seed is guessable.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Call the right function in each language, avoid the wrong ones, break a clock-seeded token, and answer interview questions.",
    minutes: 14,
    learned: [
      "Use secrets (Python), crypto.randomBytes and randomInt (Node), crypto/rand (Go), getrandom or getrandom crate (Rust), getrandom or RAND_bytes (C).",
      "Never use Math.random, Python random, C rand or Go math/rand for secrets.",
      "A token needs 128 bits or more. A UUID version 4 is not a secret.",
      "A clock seed falls to a search of a few thousand seeds. Forks, snapshots and early boot can repeat output.",
      "Passing statistical tests does not prove a generator is secure.",
    ],
    review: [
      {
        id: "token-length",
        question: "How many random bytes make a good reset token?",
        options: ["4", "8", "16 or more (128 bits)", "It does not matter if it is random"],
        answer: 2,
        why: "128 bits means 2^128 guesses, about 1.1 × 10^19 years at a trillion a second. Four bytes is a few billion guesses, which is feasible.",
      },
      {
        id: "wrong-call",
        question: "Which call is wrong for making a session key?",
        options: ["Python secrets.token_bytes(32)", "Node crypto.randomBytes(32)", "Node Math.random()", "Go crypto/rand Read"],
        answer: 2,
        why: "MDN says Math.random does not provide cryptographically secure random numbers and should not be used for anything related to security.",
      },
      {
        id: "uuid",
        question: "Can a version 4 UUID serve as a password-reset secret?",
        options: ["Yes, it has 128 bits", "No: only 122 bits are random, and the RFC says not to assume UUIDs are hard to guess or use them as security capabilities", "Yes, it is unique", "Only with the dashes removed"],
        answer: 1,
        why: "RFC 9562 fixes six of the 128 bits and says implementations should not assume UUIDs are hard to guess. Use a token made from secure random bytes.",
      },
      {
        id: "stat-tests",
        question: "A generator passes a suite of statistical tests. What follows?",
        options: ["It is a CSPRNG", "Nothing about security: our toy gives each of its 100 numbers exactly once per round, a perfect count, and one output predicts the rest", "It can be used for keys", "Its seed is secure"],
        answer: 1,
        why: "NIST's own tests document says statistical testing cannot serve as a substitute for cryptanalysis.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["drbg", "token"],
  exercises: ["lcg-step", "predict-next", "bits-needed", "byte-counts", "fair-die", "generate-block", "token-text"],
  levels,
  glossary,
  references,
}
