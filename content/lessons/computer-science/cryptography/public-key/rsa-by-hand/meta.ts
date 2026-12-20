import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  publickey: { term: "Public key", definition: "The half of an RSA key pair you give to everyone. It is two numbers, n and e, and it can lock a message but not unlock it." },
  privatekey: { term: "Private key", definition: "The half you keep secret. In this lesson it is the number d, used together with n. It unlocks what the public key locked." },
  prime: { term: "Prime", definition: "A whole number above 1 that only 1 and itself divide with nothing left over: 2, 3, 5, 7, 11, 13. A number that is not prime is a product of primes." },
  factoring: { term: "Factoring", definition: "Splitting a number into the primes that multiply to it. 55 splits into 5 and 11. Multiplying is quick at any size, but splitting a big product has no known quick method." },
  modulus: { term: "Modulus", definition: "The size of the clock, here n. Every number is replaced by its remainder after dividing by n. In RSA, n is the product of the two secret primes, and it is public." },
  phi: { term: "phi", definition: "Written φ(n), and here equal to (p − 1) × (q − 1). It counts the numbers below n that share no factor with n. Only someone who knows p and q can work it out from n." },
  exponent: { term: "Exponent", definition: "The small raised number in m³. It tells you how many copies of m to multiply together. RSA locks with the exponent e and unlocks with the exponent d." },
  inverse: { term: "Modular inverse", definition: "For a on a clock of size m, the number d with a × d leaving remainder 1 when divided by m. Multiplying by it undoes multiplying by a. On the clock of size 40, the inverse of 3 is 27, because 3 × 27 = 81 = 2 × 40 + 1." },
  gcd: { term: "Greatest common divisor", definition: "The biggest number that divides both of two numbers with nothing left over. gcd(12, 8) = 4. When it is 1, the two numbers share no factor." },
  padding: { term: "Padding", definition: "Extra bytes added around a message before the RSA power is applied, so that the number being locked is large, random and structured. Plain RSA without it is called textbook RSA and is unsafe." },
  oaep: { term: "OAEP", definition: "Optimal Asymmetric Encryption Padding. The padding scheme to use when encrypting with RSA. It mixes in fresh random bytes and a hash, so the same message locks to a different ciphertext each time and tampering is detected." },
  hybrid: { term: "Hybrid encryption", definition: "Locking a large message with a fast symmetric cipher under a fresh random key, and locking only that small key with RSA." },
  shor: { term: "Shor's algorithm", definition: "A method, published by Peter Shor in 1994, by which a large enough quantum computer would factor numbers quickly. It would break RSA at any key size in use today. No such computer exists yet." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked." },
}

const references: Reference[] = [
  {
    title: "A Method for Obtaining Digital Signatures and Public-Key Cryptosystems, Rivest, Shamir and Adleman (1978)",
    href: "https://people.csail.mit.edu/rivest/Rsapaper.pdf",
    note: "The original paper. Section III gives the scheme with the numbers e, d, n, and it even works a small example by hand.",
  },
  {
    title: "RFC 8017: PKCS #1, RSA Cryptography Specifications Version 2.2",
    href: "https://www.rfc-editor.org/rfc/rfc8017",
    note: "Section 7.1 defines RSAES-OAEP, including the limit mLen ≤ k − 2hLen − 2, and warns that the failure reasons must not be distinguishable.",
  },
  {
    title: "NIST SP 800-57 Part 1 Revision 5: Recommendation for Key Management",
    href: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final",
    note: "Table 2 pairs RSA modulus sizes with security strength: 2048 bits is 112, 3072 is 128, 7680 is 192 and 15360 is 256.",
  },
  {
    title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards (final, October 2026)",
    href: "https://csrc.nist.gov/pubs/ir/8547/final",
    note: "Sets the timeline for RSA: deprecated after 2030 and disallowed after 2035, because of quantum computers.",
  },
  {
    title: "How to factor 2048 bit RSA integers with less than a million noisy qubits, Craig Gidney (2025)",
    href: "https://arxiv.org/abs/2505.15917",
    note: "A resource estimate: under a million noisy qubits and under a week to factor a 2048-bit RSA number. It is an estimate, not a machine that exists.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how two strangers can lock and unlock messages without ever sharing a secret, and what makes it safe.",
    minutes: 12,
    learned: [
      "A shared key has to travel to the other person, and whoever carries it can copy it.",
      "RSA splits the key in two: a public key anyone can lock with, and a private key only you can unlock with.",
      "The public key is the two numbers n and e. The private key is a third number, d.",
      "Multiplying two primes is quick. Splitting the product back into them is not, and that gap is the security.",
      "With p = 5 and q = 11, the word HELLO locks to 17 15 23 23 20 and unlocks back to HELLO.",
    ],
    review: [
      {
        id: "key-delivery",
        question: "What problem does public-key encryption solve that a shared secret key cannot?",
        options: [
          "It makes encryption faster",
          "Two people who have never met can lock messages for each other without first sending a secret",
          "It removes the need for any key",
          "It makes the message shorter",
        ],
        answer: 1,
        why: "A shared key must be delivered, and the courier, or the network, can copy it. A public key is meant to be copied, so nothing secret ever has to travel.",
      },
      {
        id: "who-locks",
        question: "Eve sees your public key. What can she do with it?",
        options: ["Unlock messages sent to you", "Lock a message that only you can unlock", "Work out your private key by reading it", "Nothing at all"],
        answer: 1,
        why: "The public key locks. Anyone can use it, Eve included, and it does not help her unlock anything. That is the whole design.",
      },
      {
        id: "hard-part",
        question: "What does the safety of RSA rest on?",
        options: [
          "The recipe is secret",
          "Multiplying two big primes is quick, but splitting the product back into them is not",
          "The numbers are written in hex",
          "Nobody knows what a prime is",
        ],
        answer: 1,
        why: "n is public, and the secret key is easy to build from its two prime factors. If anyone could split n quickly, they could rebuild the private key too. The recipe itself is public.",
      },
      {
        id: "lock-twice",
        question: "In the lesson's example you lock 17 15 23 23 20 once more with the public key, e = 3. Do you get HELLO back?",
        options: ["Yes, locking twice is the same as unlocking", "No, only the private exponent d, 27, undoes the lock", "Yes, but only for the letter L", "No, because the numbers are too small"],
        answer: 1,
        why: "Unlocking needs the exponent d. Using e again gives different numbers, so locking with the public key cannot be undone with the public key.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow every step of making a key and of locking and unlocking, with the real numbers of the example.",
    minutes: 14,
    learned: [
      "On a clock of size n, a power is a repeated product where only the remainder is kept.",
      "Square and multiply makes a huge power cheap: about one squaring per binary digit of the exponent.",
      "Key making: pick p and q, then n = p × q, phi = (p − 1)(q − 1), e with no factor in common with phi, and d with e × d leaving remainder 1 after dividing by phi.",
      "Euclid's algorithm finds the gcd, and carried further it finds d.",
      "Unlocking works because e × d = 1 + k × phi, and powers wrap around the clock after phi steps.",
    ],
    review: [
      {
        id: "phi-value",
        question: "You choose p = 7 and q = 13. What is phi?",
        options: ["91", "72", "20", "84"],
        answer: 1,
        why: "phi = (p − 1) × (q − 1) = 6 × 12 = 72. n = 91 is the product, not phi.",
      },
      {
        id: "allowed-e",
        question: "phi is 40. Which of these can be the public exponent e?",
        options: ["4", "5", "10", "3"],
        answer: 3,
        why: "e must share no factor with phi, or no inverse exists. 4, 5 and 10 each share a factor with 40 (4, 5 and 10). gcd(3, 40) = 1.",
      },
      {
        id: "why-remainder",
        question: "Why take the remainder after every multiplication when computing m^e mod n?",
        options: [
          "To get a different answer",
          "To keep every number smaller than n, instead of building a number with dozens of digits",
          "The remainder is the secret",
          "Because Python requires it",
        ],
        answer: 1,
        why: "17 to the 27th has 34 digits. Reducing after each step gives the same final remainder, and nothing bigger than n × n is ever held.",
      },
      {
        id: "why-works",
        question: "Why does unlocking bring the message back?",
        options: [
          "d is just e written backwards",
          "Locking then unlocking raises m to the power e × d, and e × d is 1 plus a multiple of phi, so the clock wraps back to m",
          "n is secretly the message",
          "It only works for the letter A",
        ],
        answer: 1,
        why: "For our key, 3 × 27 = 81 = 1 + 2 × 40. Raising to the power 81 is like raising to the power 1, because every phi steps the powers of m return to the start.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write gcd, powers on a clock, the inverse, key making, locking, unlocking and a codebreaker, one tested function at a time.",
    minutes: 15,
    learned: [
      "You wrote gcd, modPow, modInverse, makeKeys, encryptWord, decryptWord and crack.",
      "Together they make a complete textbook RSA: from primes to a locked word and back, and a codebreaker for tiny n.",
      "The inverse must be reduced into 0 to phi − 1, and the power must reduce after every multiplication.",
      "Your RSA is for learning. Its numbers are tiny and it has no padding.",
    ],
    review: [
      {
        id: "negative-inverse",
        question: "Your modInverse(3, 40) returns -13. What is the fix?",
        options: ["Return 13", "Add 40 and take the remainder: -13 becomes 27", "Use a bigger prime", "Nothing, -13 works as d"],
        answer: 1,
        why: "-13 and 27 are the same place on the clock of size 40. Reduce into 0 to 39 so that the result is the d you expect.",
      },
      {
        id: "d-check",
        question: "A quick test that d is right for e = 3 and phi = 40?",
        options: ["3 × d leaves remainder 1 when divided by 40", "d is smaller than e", "d is prime", "d is odd"],
        answer: 0,
        why: "d is by definition the inverse of e on the clock of size phi. 3 × 27 = 81, and 81 mod 40 = 1.",
      },
      {
        id: "letter-bound",
        question: "Why must each number you lock be smaller than n?",
        options: [
          "Bigger numbers are not allowed in code",
          "Numbers of n or more wrap around, so two different messages would look the same",
          "n has to be even",
          "It does not matter",
        ],
        answer: 1,
        why: "The clock has only n places. A message of n + 3 lands on the same place as 3, and unlocking can only return the smaller one.",
      },
      {
        id: "ship-own",
        question: "Your RSA passes every test. Why should you still not use it to protect real data?",
        options: [
          "It is too slow in Python",
          "Tiny numbers can be factored on the spot, and with no padding the same letter always locks to the same number",
          "Tests are not trusted",
          "RSA is not allowed any more",
        ],
        answer: 1,
        why: "Tests prove the maths. They do not prove that n is big enough, that the locks are randomised, or that tampering is caught.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use real RSA safely, see exactly how the textbook version fails, and answer common RSA interview questions.",
    minutes: 14,
    learned: [
      "Textbook RSA is unsafe: the same message always locks the same way, a short message with e = 3 falls to a cube root, and locks can be multiplied.",
      "Real RSA adds OAEP padding. Use a 3072-bit or longer key and the public exponent 65537.",
      "RSA locks only a short message, so real systems lock a random key with RSA and the data with AES (hybrid encryption).",
      "RSA falls to a large quantum computer, so NIST deprecates it after 2030 and disallows it after 2035.",
    ],
    review: [
      {
        id: "oaep-adds",
        question: "What does OAEP padding add to RSA encryption?",
        options: [
          "A longer key",
          "Fresh random bytes and a checkable structure, so equal messages lock differently and tampering is caught",
          "Faster decryption",
          "A second private key",
        ],
        answer: 1,
        why: "Padding is what makes the locked number large, random and structured. Without it, the same input always gives the same output, and small messages can be undone with a root.",
      },
      {
        id: "cube-root",
        question: "With e = 3 and no padding, a message so short that m³ is smaller than n is locked. How does an attacker read it?",
        options: ["Guess the private key", "Take the ordinary cube root of the ciphertext", "Factor n", "Add n to the ciphertext"],
        answer: 1,
        why: "The clock never wrapped, so the ciphertext is exactly m³. A cube root needs no key.",
      },
      {
        id: "long-message",
        question: "You need to send a 5 MB file to someone's public key. What is the standard way?",
        options: [
          "Cut the file into RSA-sized pieces and lock each one",
          "Lock the file with AES under a fresh random key, and lock only that key with RSA",
          "Use a bigger n until it fits",
          "Compress the file first",
        ],
        answer: 1,
        why: "RSA can lock only a few hundred bytes and is slow. AES locks the data fast, and RSA carries the small AES key. This is hybrid encryption.",
      },
      {
        id: "quantum",
        question: "Which statement about RSA and quantum computers is right?",
        options: [
          "Doubling the key size makes RSA safe against them",
          "Shor's algorithm would break RSA at every size in use, so it is being replaced rather than lengthened",
          "Quantum computers only attack AES",
          "RSA is already broken",
        ],
        answer: 1,
        why: "Shor's algorithm factors in a time that grows only slowly with the size of n, so longer keys do not rescue RSA. No machine that large exists yet, which is why the replacement is planned for 2030 to 2035.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["rsa", "oaep"],
  exercises: ["gcd", "mod-pow", "mod-inverse", "make-keys", "encrypt-word", "decrypt-word", "crack"],
  levels,
  glossary,
  references,
}
