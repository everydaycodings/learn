import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  homomorphic: { term: "Homomorphic", definition: "A lock that lets you do arithmetic on locked numbers. The result is a locked number that opens to what the same arithmetic would have given on the open ones." },
  ciphertext: { term: "Ciphertext", definition: "A locked number. Anyone can hold and pass it on, but only the key owner can read what is inside." },
  plaintext: { term: "Plaintext", definition: "The number (or text) before it is locked, and after it is opened." },
  paillier: { term: "Paillier", definition: "A lock invented by Pascal Paillier in 1999. Multiplying two locked numbers gives a locked sum, so it adds without the key. It cannot multiply two locked numbers together." },
  modulus: { term: "Modulus", definition: "The number that arithmetic wraps around at. With modulus 35, 20 + 20 is 5, because 40 leaves remainder 5 when divided by 35." },
  prime: { term: "Prime", definition: "A whole number above 1 that only 1 and itself divide, such as 5, 7, 11 or 13. The two secret primes make the key." },
  lcm: { term: "Least common multiple", definition: "The smallest number that both numbers divide. For 4 and 6 it is 12." },
  rsa: { term: "Textbook RSA", definition: "RSA with no padding: the locked number is just m to the power e, remainder n. Real systems add padding. Without it, locked numbers multiply, which is the flaw this lesson uses as a contrast." },
  malleable: { term: "Malleable", definition: "A ciphertext is malleable if someone can change it into another valid ciphertext whose content is related to the original in a known way, without the key. Every homomorphic scheme is malleable on purpose." },
  noise: { term: "Noise", definition: "A small random error added on purpose when a number is locked in a lattice scheme. It is what makes the lock hard to break, and it grows with every operation. If it grows too large, the number cannot be opened." },
  lwe: { term: "Learning with errors", definition: "A problem built from noisy linear equations. Solving it without the secret is believed to be hard even for quantum computers, and most modern homomorphic schemes rest on it, or on a ring version of it." },
  bootstrapping: { term: "Bootstrapping", definition: "Running the opening step of a ciphertext while it is still locked, to get a new ciphertext of the same number with small noise again. It lets a scheme compute for as long as you like, at a high cost." },
  she: { term: "Partially, somewhat and fully homomorphic", definition: "Partially: one kind of operation, as many times as you like (Paillier adds). Somewhat or leveled: both kinds, but only a limited number deep. Fully: both kinds, without a limit, usually by bootstrapping." },
  mac: { term: "MAC", definition: "Message authentication code: a short tag computed from a message and a shared secret key. It shows that the message has not been changed since the tag was made." },
  zk: { term: "Zero-knowledge proof", definition: "A way to convince someone that a statement is true, for example that a locked number is a 0 or a 1, without showing anything else." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a server can add two numbers it cannot read.",
    minutes: 11,
    learned: [
      "A homomorphic lock lets you compute on locked numbers, and only the key owner reads the answer.",
      "With Paillier, multiplying two locked numbers gives a locked sum.",
      "Locking the same number twice gives two different ciphertexts.",
      "This key wraps around at 35, so real keys use enormous numbers.",
    ],
    review: [
      { id: "i1", question: "A server holds a locked 12 and a locked 9, and no key. What can it do?", options: ["Read both numbers and add them", "Multiply the two locked numbers to get a locked 21", "Nothing: it can only store them"], answer: 1, why: "With Paillier, multiplying two ciphertexts gives a ciphertext of the sum. The server never reads 12, 9 or 21." },
      { id: "i2", question: "The owner locks 12 twice, with two different random numbers. What do the two ciphertexts look like?", options: ["The same", "Different, and both open to 12", "Different, and only one opens to 12"], answer: 1, why: "A fresh random number goes into every lock, so the same 12 looks different each time. This is what stops anyone spotting that two ciphertexts hold the same number." },
      { id: "i3", question: "The key holds numbers below 35. What does a locked 20 plus a locked 20 open to?", options: ["40", "5", "It cannot be opened"], answer: 1, why: "The count starts again from 0 at 35. 40 leaves remainder 5 when divided by 35, so the owner reads 5. Real keys are so large that sums never reach the limit." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow every step of Paillier, see why textbook RSA is a trap, and explain noise and bootstrapping.",
    minutes: 13,
    learned: [
      "A number is hidden in the n part of 1 + m n, then masked with r to the n.",
      "Multiplying two such numbers adds what is hidden, because the n squared part disappears.",
      "Textbook RSA multiplies, so anyone can change the content of a message in transit.",
      "Lattice schemes add noise that grows with each operation, and bootstrapping resets it.",
    ],
    review: [
      { id: "h1", question: "Why does multiplying two Paillier ciphertexts add the hidden numbers?", options: ["The server quietly opens them", "(1 + 12 n) times (1 + 9 n) leaves 1 + 21 n, because the n squared part disappears", "Multiplication and addition are the same thing"], answer: 1, why: "Modulo n squared, any piece with n times n vanishes. What is left of the product is 1 + (12 + 9) n. The random masks multiply to another mask, which the key removes." },
      { id: "h2", question: "Textbook RSA with n = 55 and e = 3 turns 3 into 27. Someone multiplies 27 by the RSA lock of 2, which is 8, and gives the result to the owner. What does the owner open?", options: ["5", "6", "An error: the ciphertext was changed"], answer: 1, why: "27 × 8 = 216, which leaves 51 when divided by 55, and 51 is the lock of 6. RSA has no way to notice the change, because multiplying locked numbers is a normal valid operation." },
      { id: "h3", question: "Why can a lattice scheme not add and multiply for ever?", options: ["Noise grows with each operation, and past a limit the number cannot be opened", "The key wears out", "The ciphertext gets shorter"], answer: 0, why: "Each lock carries a small error. Operations add to it, and multiplications grow it much faster. When it passes the limit, opening gives the wrong number." },
      { id: "h4", question: "What does bootstrapping do?", options: ["It makes the key longer", "It gives a new ciphertext of the same number with small noise, by opening the old one while it is still locked", "It removes the noise by decrypting on the server"], answer: 1, why: "The scheme runs its own opening step on locked data, using an encrypted copy of the key. The server never sees the number or the key, and the result has fresh, small noise." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write Paillier from scratch with small numbers and make it pass.",
    minutes: 14,
    learned: [
      "Key: n = p q, lam = least common multiple of p-1 and q-1, mu = inverse of lam mod n.",
      "Encrypt: (1 + m n) r^n mod n squared. Add: multiply. Scale: raise to a power. Decrypt: L(c^lam) times mu mod n.",
      "r must be fresh and share no factor with n. Reusing r leaks the difference of two numbers.",
      "These tiny keys are for learning: they break instantly.",
    ],
    review: [
      { id: "b1", question: "Two numbers are locked with the same r, for example 12 and 9 with r = 4. What can anyone do with the two ciphertexts?", options: ["Nothing", "Divide one by the other and read the difference, 3, without a key", "Read both numbers"], answer: 1, why: "429 and 709 divide, mod 1225, to 106, which is 1 + 3 × 35. Taking off the 1 and dividing by 35 gives 3, which is 12 minus 9. The mask r cancels exactly when it is reused." },
      { id: "b2", question: "Why must the code refuse an r that shares a factor with n, such as r = 5 when n = 35?", options: ["The ciphertext would not open", "The ciphertext and n would then share the factor 5, and anyone could find the secret primes with gcd", "r must be even"], answer: 1, why: "With r = 5, the ciphertext has the factor 5 in it, so gcd(ciphertext, 35) is 5. That is p. Knowing p, anyone finds q and the whole key." },
      { id: "b3", question: "In decryption, which step gives m times lam?", options: ["c to the lam mod n squared", "L of that: take off 1, divide by n", "multiplying by mu"], answer: 1, why: "c to the lam is 1 + (m lam) n. L takes off the 1 and divides by n, which leaves m lam. Multiplying by mu, the inverse of lam, then leaves m." },
    ],
  },
  {
    id: "expert",
    title: "Use it at work",
    promise: "Pick between Paillier, BFV, CKKS and TFHE, size the keys, and know what to add around a ciphertext that anyone can change.",
    minutes: 14,
    learned: [
      "Real Paillier uses a 2048-bit n, so a ciphertext is about 4096 bits, and one lock takes tens of milliseconds.",
      "BFV is for exact whole numbers, CKKS for approximate real numbers, TFHE for bits and lookups.",
      "A homomorphic ciphertext has no integrity: add a MAC for transit, and a proof for a server you do not trust.",
      "Paillier falls to a large quantum computer. Lattice schemes are built to survive it.",
    ],
    review: [
      { id: "e1", question: "A 2048-bit Paillier n gives ciphertexts of about 4096 bits. Why twice as long?", options: ["Each ciphertext holds two numbers", "Arithmetic is done modulo n squared", "Of the random number r"], answer: 1, why: "Everything is worked out modulo n squared, and n squared has about twice as many bits as n. A ciphertext fits in 512 bytes." },
      { id: "e2", question: "A server adds ciphertexts and sends back a result with a MAC tag made with a key it shares with you. What does the tag not protect you against?", options: ["Someone changing the result on the network", "The server itself adding a wrong number", "Someone without the shared key forging a new tag"], answer: 1, why: "The tag only shows the server sent exactly these bytes. A lying server tags its own wrong answer. To catch that you need a proof of correct computation, or to compute it yourself some other way." },
      { id: "e3", question: "In an encrypted vote count, one voter sends a locked 1000 instead of a locked 1. What stops it?", options: ["A MAC on the ciphertext", "A zero-knowledge proof that each locked number is 0 or 1", "A longer key"], answer: 1, why: "The server cannot see what is inside, and a MAC only shows who sent it. A proof that the locked number is 0 or 1 is checked without revealing the vote." },
      { id: "e4", question: "Which statement about quantum computers is right for Paillier?", options: ["It resists them, since it is a lattice scheme", "A large quantum computer running Shor's algorithm would break the factoring problem it rests on", "Quantum computers only attack hashes"], answer: 1, why: "Paillier is secure only while factoring n is hard. Shor's algorithm factors on a large enough quantum computer. BFV, CKKS and TFHE rest on lattice problems that are believed to resist." },
    ],
  },
]

const references: Reference[] = [
  { title: "Paillier, Public-Key Cryptosystems Based on Composite Degree Residuosity Classes (EUROCRYPT 1999)", href: "https://www.cs.tau.ac.il/~fiat/crypt07/papers/Pai99pai.pdf", note: "The scheme in this lesson, and its additive identities." },
  { title: "Gentry, Fully Homomorphic Encryption Using Ideal Lattices (Fields Institute talk, 2009)", href: "http://www.fields.utoronto.ca/av/slides/08-09/crypto/gentry/download.pdf", note: "Slides on bootstrapping: refresh a ciphertext by decrypting it homomorphically." },
  { title: "NIST SP 800-57 Part 1 Revision 5, Recommendation for Key Management", href: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf", note: "Table 2: a 2048-bit modulus gives 112 bits of security, a 3072-bit one gives 128." },
  { title: "OpenFHE", href: "https://github.com/openfheorg/openfhe-development", note: "An open library with BFV, BGV, CKKS and DM/FHEW and CGGI (TFHE) schemes." },
  { title: "Apple swift-homomorphic-encryption", href: "https://github.com/apple/swift-homomorphic-encryption", note: "BFV in use for Live Caller ID Lookup, with a warning that BFV is not CCA secure and output must be validated." },
]

export const meta: LessonMeta = {
  langs,
  code: ["homo-paillier", "homo-real"],
  exercises: ["l-function", "keygen", "encrypt", "decrypt", "add", "scale"],
  levels,
  glossary,
  references,
}
