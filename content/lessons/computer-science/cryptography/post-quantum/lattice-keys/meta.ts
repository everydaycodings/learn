import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  keyexchange: { term: "Key exchange", definition: "Two parties who have never met agreeing on one secret key while someone listens. RSA, Diffie-Hellman and elliptic curves are used for it today." },
  quantum: { term: "Quantum computer", definition: "A machine that computes with quantum physics instead of ordinary bits. It is not a faster ordinary computer: it is very good at a few kinds of problems, and no machine yet is big and reliable enough to break today's cryptography." },
  shor: { term: "Shor's algorithm", definition: "A method published by Peter Shor in 1994. On a large enough quantum computer it factors big numbers and solves discrete logarithms quickly, which would break RSA, Diffie-Hellman and elliptic curves." },
  grover: { term: "Grover's algorithm", definition: "A quantum way to search a list in about the square root of the usual number of steps. It cuts a key search from 2^256 steps to about 2^128, which is still out of reach." },
  hndl: { term: "Harvest now, decrypt later", definition: "Recording encrypted traffic today and keeping it until a quantum computer can break the key exchange. It is why data that must stay secret for many years needs protecting before such a machine exists." },
  modulo: { term: "Clock arithmetic", definition: "Counting on a clock with q positions, so that after q - 1 you are back at 0. Also called working modulo q. This lesson uses q = 97." },
  vector: { term: "Vector", definition: "A short list of numbers. The secret in this lesson is a vector of four numbers: 3, 1, 4, 2." },
  dot: { term: "Dot product", definition: "Multiply two lists of the same length place by place and add the results. The dot product of 1 2 3 and 4 5 6 is 4 + 10 + 18 = 32." },
  lwe: { term: "Learning with errors (LWE)", definition: "The problem of finding a secret from equations that each have a small error added. Without the errors it is easy; with them nobody knows a fast way, on an ordinary or a quantum computer." },
  error: { term: "Error", definition: "A small random number added to each equation on purpose. Not a mistake: it is the part that makes the puzzle hard." },
  budget: { term: "Error budget", definition: "How much the errors may add up to before decryption goes wrong. Here it is a quarter turn of the clock, 24. Past it, a 0 can look like a 1." },
  kem: { term: "Key encapsulation mechanism (KEM)", definition: "A way to share a key using a public key: one side makes a random key and a ciphertext that hides it (encapsulation), and the owner of the private key recovers the same key from the ciphertext (decapsulation)." },
  lattice: { term: "Lattice", definition: "A regular grid of points made by repeating a few steps in every direction. Finding the grid point nearest to a given spot is easy with short, tidy steps and hard with long, skewed ones." },
  mlkem: { term: "ML-KEM", definition: "Module-Lattice-based Key-Encapsulation Mechanism, the standard in FIPS 203 (August 2024). It grew out of CRYSTALS-Kyber and is built on learning with errors over polynomials." },
  hybrid: { term: "Hybrid key exchange", definition: "Running a classical and a post-quantum key exchange together and joining their secrets, so an attacker must break both. X25519MLKEM768 in TLS is one." },
  implicit: { term: "Implicit rejection", definition: "ML-KEM does not report an error for a forged ciphertext. It returns a different, random-looking key instead, so the failure shows up later." },
}

const references: Reference[] = [
  { title: "FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard (NIST, August 2024)", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf", note: "The standard. Table 2 has the parameter sets and q = 3329, Table 3 the sizes of keys and ciphertexts." },
  { title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards (final, October 2026)", href: "https://doi.org/10.6028/NIST.IR.8547", note: "Quantum-vulnerable public-key algorithms are deprecated after 2030 and disallowed after 2035. Includes the earlier US federal deadlines." },
  { title: "RFC 10024: Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3", href: "https://www.rfc-editor.org/rfc/rfc10024.html", note: "Defines X25519MLKEM768, with its key share sizes and the order of the two secrets." },
  { title: "How to factor 2048 bit RSA integers with less than a million noisy qubits (Craig Gidney, 2025)", href: "https://arxiv.org/abs/2505.15917", note: "A resource estimate, not a demonstration: what a quantum computer would need to break RSA-2048." },
  { title: "KyberSlash: Exploiting secret-dependent division timings in Kyber implementations (Bernstein et al., IACR ePrint 2024/1049)", href: "https://eprint.iacr.org/2024/1049", note: "Why ML-KEM should come from a maintained, constant-time library." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why quantum computers threaten today's key exchange, and why small errors make equations hard to solve.",
    minutes: 12,
    learned: [
      "A key exchange lets two strangers share a key. RSA, Diffie-Hellman and elliptic curves do it today, and a large quantum computer running Shor's algorithm would break all three.",
      "Grover's algorithm barely dents AES-256 and SHA-256, so the symmetric parts stay.",
      "Harvest now, decrypt later: traffic recorded today could be read later, so long-lived secrets need protecting first.",
      "Exact equations are easy to solve. Adding a small error to each makes them very hard. That is learning with errors.",
      "A bit can hide on a clock as near 0 or near half a turn, and still be read after small errors.",
    ],
    review: [
      { id: "shor", question: "Which problems does Shor's algorithm make easy on a large quantum computer?", options: ["Factoring and discrete logarithms", "Searching an unsorted list", "Computing hashes", "Adding big numbers"], answer: 0, why: "Factoring is behind RSA, and discrete logarithms are behind Diffie-Hellman and elliptic curves. Searching is Grover's job, and it only gives a square-root speed-up." },
      { id: "hndl", question: "Why does 'harvest now, decrypt later' matter before any quantum computer exists?", options: ["Recorded traffic can be broken later, so secrets with a long life are already at risk", "Quantum computers can read the network today", "It makes AES keys shorter", "It only affects signatures"], answer: 0, why: "An attacker can record the encrypted key exchange now and break it when the machine exists. Only data that stays secret for many years is at risk." },
      { id: "aes", question: "Why is AES-256 still fine against a quantum computer?", options: ["Grover's algorithm cuts 2^256 key guesses to about 2^128, which is still far out of reach", "Quantum computers cannot run AES", "AES-256 is a lattice scheme", "The key is never sent"], answer: 0, why: "Grover only gives a square-root speed-up on search. Square root of 2^256 is 2^128, a 39-digit number of steps." },
      { id: "errors", question: "What turns easy clock equations into a hard problem?", options: ["A small error added to each answer", "A bigger clock", "Hiding the matrix", "Using fewer equations"], answer: 0, why: "The matrix is public. Without errors a solver finds the secret from four clues. With a small error in each, the solver's answer is nowhere near the secret." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a key from secret to shared bytes on one small clock, and say when decryption fails and why.",
    minutes: 13,
    learned: [
      "The public key is the matrix A and b = A·s + e. The secret is s. The errors e are thrown away.",
      "To hide a bit, add some rows of A and b, and turn the result half a clock for a 1.",
      "Taking away u·s leaves the bit's position plus the added-up errors. Near 0 reads 0, far from 0 reads 1.",
      "Decryption works while the errors add up to less than a quarter turn, the error budget.",
      "A key encapsulation mechanism hides eight or 256 random bits this way, and both sides end with the same key.",
      "The lattice picture: finding the nearest grid point is easy with short steps and hard without.",
    ],
    review: [
      { id: "wrap", question: "Alice computes v − u·s on a clock of 97 and gets 96. What bit was hidden, if the errors are small?", options: ["0", "1", "It cannot be read", "96"], answer: 0, why: "96 is one step below 0 on the clock, so it is a 0 with an error of −1. Only the distance from 0, the short way round, matters." },
      { id: "budget", question: "On a clock of 97, how far can the added-up errors move a bit before it is misread?", options: ["Up to a quarter turn, 24 positions", "Up to half a turn, 48", "Any amount", "Only 1"], answer: 0, why: "A 0 sits at 0 and a 1 at about 48. They are 48 apart, so errors beyond 24 in the wrong direction make one look closer to the other." },
      { id: "cancel", question: "Why can the owner decrypt but an eavesdropper cannot?", options: ["The owner's secret cancels the exact part of the sums and leaves only the small errors", "The owner has a faster computer", "The ciphertext is hidden", "The owner knows which rows were added"], answer: 0, why: "v − u·s equals the bit's position plus the added-up errors. Without s there is nothing to subtract, and the sums look like random numbers." },
      { id: "kem", question: "In a key encapsulation mechanism, what does Bob send to Alice?", options: ["A ciphertext that hides a random key he made", "The key itself", "His private key", "A signature"], answer: 0, why: "Bob makes a fresh random key and hides it in a ciphertext under Alice's public key. Alice recovers the same key with her private key." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write toy learning with errors from scratch: public key, encrypt a bit, decrypt it, and recover the secret from exact equations.",
    minutes: 14,
    learned: [
      "You wrote the dot product on a clock, the public key, encrypting a bit, decrypting it, the signed gap, and an exact solver.",
      "Negative remainders are the usual bug: -1 % 97 is -1 in TypeScript, C, Go and Rust, but 96 in Python.",
      "Decryption must measure distance the short way round the clock, not compare d with a number.",
      "The toy is not secure. Four secret numbers are far too few, and it has no protection against forged ciphertexts.",
    ],
    review: [
      { id: "neg", question: "In TypeScript, what is (3 − 4) % 97?", options: ["-1", "96", "1", "0"], answer: 0, why: "JavaScript keeps the sign of the first number. Add 97 before taking the remainder to land on 96." },
      { id: "dist", question: "Why does decrypt compute min(d, q − d)?", options: ["A 0 with a negative error sits just below q, and the distance from 0 must be the short way round", "To make the number smaller", "To avoid a division by zero", "Because q is odd"], answer: 0, why: "A leftover of 96 is a 0 with an error of −1. Comparing 96 itself with 24 would read it as a 1." },
      { id: "fail", question: "At error size 8 a few messages fail. Why only a few?", options: ["Failure needs the added-up errors to reach 24, which only a few sets of rows do", "The generator is random", "Bits equal to 0 never fail", "The key is too short"], answer: 0, why: "Each error is at most 8 and a set of rows adds up only some of them. Only sets that pick all the negative errors and none of the positive ones reach −24." },
      { id: "toy", question: "Why is this toy not secure?", options: ["With four secret numbers a loop can try every secret in seconds", "It uses a clock", "The errors are too small", "It encrypts bits"], answer: 0, why: "There are 97^4, about 88 million, possible secrets, and checking each takes microseconds. Real parameters hide hundreds of numbers." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use ML-KEM from a real library, know the sizes and timelines, and answer interview questions.",
    minutes: 14,
    learned: [
      "ML-KEM (FIPS 203) has three sets. ML-KEM-768 has a 1184-byte public key, a 1088-byte ciphertext and a 32-byte shared secret.",
      "TLS uses X25519MLKEM768, a hybrid, so an attacker must break both parts.",
      "NIST IR 8547 (October 2026): quantum-vulnerable public-key algorithms are deprecated after 2030 and disallowed after 2035, and some US federal systems have earlier deadlines.",
      "Start with an inventory of where you use RSA, Diffie-Hellman and curves, and which data must stay secret longest.",
      "Use a maintained library. A forged ciphertext gives a different key, not an error, and implementation timing leaks such as KyberSlash were real.",
    ],
    review: [
      { id: "size", question: "How long is an ML-KEM-768 public key (encapsulation key)?", options: ["1184 bytes", "32 bytes", "800 bytes", "1088 bytes"], answer: 0, why: "FIPS 203 Table 3: 1184 bytes. 800 is ML-KEM-512's, and 1088 is the ML-KEM-768 ciphertext." },
      { id: "reject", question: "A forged ML-KEM ciphertext reaches the private key owner. What does decapsulation do?", options: ["Returns a different, random-looking key and no error", "Raises an error", "Returns the real key", "Returns all zeros"], answer: 0, why: "Implicit rejection: the failure is hidden on purpose, so it shows up when the two sides' keys differ and the next message fails to authenticate." },
      { id: "hybrid", question: "Why does TLS combine X25519 with ML-KEM-768?", options: ["An attacker must break both, so a flaw in the newer ML-KEM does not expose the connection", "It is faster", "ML-KEM cannot be used alone", "The sizes are smaller"], answer: 0, why: "ML-KEM is much newer than elliptic curves. Joining the two secrets means the connection is safe unless both fail." },
      { id: "timeline", question: "Under NIST IR 8547 (final, October 2026), when are quantum-vulnerable public-key algorithms disallowed in NIST standards?", options: ["After 2035", "After 2030", "After 2027", "After 2040"], answer: 0, why: "They are deprecated after 2030 and disallowed after 2035. High-value US federal systems have an earlier deadline of 31 December 2030 for key establishment." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["lwe"],
  exercises: ["dot-mod", "make-b", "encrypt-bit", "decrypt-bit", "residual", "solve-exact"],
  levels,
  glossary,
  references,
}
