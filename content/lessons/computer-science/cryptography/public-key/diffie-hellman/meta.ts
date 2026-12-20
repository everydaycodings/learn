import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  eavesdropper: { term: "Eavesdropper", definition: "Someone who can see everything sent between two people but cannot change it. In this lesson she is called Eve." },
  keyexchange: { term: "Key exchange", definition: "A way for two people to end up with the same secret key without ever sending it. Diffie–Hellman is the best known." },
  discretelog: { term: "Discrete logarithm", definition: "Finding the exponent x from g, p and the value g to the power x on a clock of p. Easy to state, and very slow to solve when p is large." },
  kdf: { term: "Key derivation function", definition: "A function that turns a shared secret and a label into one or more safe keys. HKDF is the usual one." },
  mitm: { term: "Man in the middle", definition: "An attacker who sits between two people, catches their messages and passes on her own, so each thinks they are talking to the other." },
  ephemeral: { term: "Ephemeral key", definition: "A key made for one exchange and deleted afterwards. The E in DHE and ECDHE." },
  fs: { term: "Forward secrecy", definition: "The property that stealing a long-term key later does not open past sessions, because each session's secret was temporary and is gone." },
  logjam: { term: "Logjam", definition: "A 2015 attack on Diffie–Hellman in TLS. Many servers shared the same few primes, so an attacker could do the heavy work once, and a man in the middle could push vulnerable servers down to weak 512-bit parameters." },
}

const references: Reference[] = [
  {
    title: "RFC 7748: Elliptic Curves for Security",
    href: "https://www.rfc-editor.org/rfc/rfc7748",
    note: "Defines X25519. Section 6.1 describes the exchange and the all-zero check, and has the test values used for this lesson. Section 7 covers small-order points and the security level.",
  },
  {
    title: "RFC 9846: The Transport Layer Security (TLS) Protocol Version 1.3",
    href: "https://www.rfc-editor.org/rfc/rfc9846",
    note: "How TLS 1.3 runs the exchange: key shares, named groups, forward secrecy, and the MUST check for an all-zero X25519 result.",
  },
  {
    title: "RFC 7919: Negotiated Finite Field Diffie-Hellman Ephemeral Parameters for TLS",
    href: "https://www.rfc-editor.org/rfc/rfc7919",
    note: "The named ffdhe groups, the check 1 < Y < p - 1 in section 5.1, and strength estimates for each group size.",
  },
  {
    title: "Imperfect Forward Secrecy: How Diffie-Hellman Fails in Practice (Logjam)",
    href: "https://weakdh.org/",
    note: "The summary page for the 2015 paper by Adrian and others: the 512-bit downgrade, shared primes, and what a nation-state could break.",
  },
  {
    title: "RFC 10024: Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3",
    href: "https://www.rfc-editor.org/rfc/rfc10024",
    note: "Defines X25519MLKEM768: share sizes, how the two secrets are joined, and the registry entry.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how two people agree on a secret while someone hears everything they say, and where the paint picture stops being true.",
    minutes: 12,
    learned: [
      "Two people can end up with the same secret number without ever sending it. That is a key exchange.",
      "Each mixes a private ingredient into a shared one, they swap the mixes in the open, and each adds their own again.",
      "It works because the order of mixing does not matter, and because the mixing step is easy to do and very slow to undo.",
      "Paint can be unmixed with the right tools and cannot tell you who made a pot, so the real version needs more.",
    ],
    review: [
      {
        id: "send-secret",
        question: "In a Diffie–Hellman exchange, which of these is sent across the open room?",
        options: ["The shared secret", "Each person's secret ingredient", "A mix of the common ingredient and a secret one", "The final result"],
        answer: 2,
        why: "Only the mixes cross the room. The secrets stay at home, and the shared result is built separately on each side.",
      },
      {
        id: "why-same",
        question: "Why do Alice and Bob end up with the same colour?",
        options: [
          "Eve tells them both",
          "Each pot holds one part of the same three paints, and the order of mixing does not change a colour",
          "They agree on the colour at the end",
          "The pots are swapped twice",
        ],
        answer: 1,
        why: "Common plus Alice's plus Bob's is the same mix whoever pours first.",
      },
      {
        id: "one-way",
        question: "What makes the paint trick safe from an eavesdropper?",
        options: [
          "She cannot see the pots",
          "Mixing is easy, and getting a secret paint back out of a mixed pot is not",
          "The secret paints are very expensive",
          "Nobody ever listens",
        ],
        answer: 1,
        why: "That one-way step is the whole idea. Eve sees the pots, but cannot work backwards from them.",
      },
      {
        id: "paint-weakness",
        question: "Which is a place where the paint picture is wrong?",
        options: [
          "A pot cannot be mixed twice",
          "A chemist can subtract the known paint from a pot, and a pot does not show who mixed it",
          "Paint has no colour",
          "Three paints are too many",
        ],
        answer: 1,
        why: "Real paint can be unmixed a little, and the number version needs a step that cannot be. Neither version proves who made a pot.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the exchange with real numbers, and see why both sides agree and what an eavesdropper is stuck on.",
    minutes: 14,
    learned: [
      "Numbers live on a clock: after each multiplication, keep only what is left on the dial.",
      "The base g is raised to a secret exponent. Alice sends g^a and Bob sends g^b, and both then compute g^(a×b).",
      "With p = 23, g = 5, a = 6 and b = 15, Alice sends 8, Bob sends 19, and both get 2.",
      "A good base takes many steps before its powers repeat, and a generator takes the most. A bad one leaves only a few possible public values.",
      "Eve must find an exponent from a result. That is the discrete logarithm, and it means searching.",
    ],
    review: [
      {
        id: "alice-sends",
        question: "With p = 23, g = 5 and a = 6, what does Alice send?",
        options: ["6", "8", "15", "19"],
        answer: 1,
        why: "5^6 = 15625, and 15625 leaves 8 after taking away 679 laps of 23.",
      },
      {
        id: "same-exponent",
        question: "Alice raises Bob's public value to her secret a, and Bob raises Alice's to his secret b. Which power of g do both end up with?",
        options: ["g^(a+b)", "g^(a×b)", "g^a", "g^b"],
        answer: 1,
        why: "A power of a power multiplies the exponents: (g^b)^a and (g^a)^b are both g^(a×b).",
      },
      {
        id: "bad-base",
        question: "On a clock of 23, why is g = 22 a bad base?",
        options: [
          "It is bigger than the secrets",
          "Its powers only ever give 1 or 22, so an eavesdropper has two guesses",
          "It is not a whole number",
          "It makes the clock too small",
        ],
        answer: 1,
        why: "22 is −1 on this clock. Squared it is 1, so the powers swing between 22 and 1 forever.",
      },
      {
        id: "eve-stuck",
        question: "Eve knows p, g, A and B. What does she need to find to get the shared secret?",
        options: ["The common paint", "One of the secret exponents, a or b", "The clock", "Nothing, she can compute it directly"],
        answer: 1,
        why: "The shared secret is B^a or A^b. She has neither a nor b, and finding one from a public value is the discrete logarithm problem.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the exchange yourself: public values, the power on a clock, both sides, generators, Eve's search and a check on what you receive.",
    minutes: 15,
    learned: [
      "You wrote the public value, square and multiply, both sides of the exchange, the order of a base, a generator test, brute-force discrete log and a public-value check.",
      "You joined them into an exchange that gives A=8 B=19 and 2 on both sides, and Eve's search needs 6 tries.",
      "Each side must combine the other's public value with its own secret.",
      "Your own version is for learning. It has a tiny clock, no check on input and no authentication.",
    ],
    review: [
      {
        id: "mismatch",
        question: "Alice's side gives 2 and Bob's gives 13. What is the most likely bug?",
        options: [
          "The clock is too small",
          "One side raised its own public value to its own secret",
          "The base is a generator",
          "The secrets are too long",
        ],
        answer: 1,
        why: "Each side needs the other's public value and its own secret. Using your own public value gives a different number on each side.",
      },
      {
        id: "no-huge",
        question: "Why does modPow take the remainder after every multiplication?",
        options: [
          "To save a line of code",
          "So that no number grows past p times p, even when the exponent has hundreds of digits",
          "Because the answer is always smaller than p",
          "To make the loop run backwards",
        ],
        answer: 1,
        why: "Building the full power first would take more memory than exists. The answer on the clock is the same after every step.",
      },
      {
        id: "order",
        question: "What does order(2, 23) return?",
        options: ["22", "23", "11", "2"],
        answer: 2,
        why: "The powers of 2 on the clock of 23 come back to 1 after 11 steps, so 2 is not a generator.",
      },
      {
        id: "ship-own",
        question: "Your exchange prints the same number on both sides. Why should you still not ship it?",
        options: [
          "Python cannot do powers",
          "It uses a tiny clock, does not check what it receives and does not prove who sent it",
          "The listings are too long",
          "Both sides should print different numbers",
        ],
        answer: 1,
        why: "Matching output is the easy part. Real code needs big groups or X25519, input checks, a key derivation function and authentication.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use X25519 safely, know why authentication is needed, and answer common interview questions about key exchange.",
    minutes: 15,
    learned: [
      "Use X25519 from a library with fresh keys, and derive the real key with HKDF, using a label and both public values.",
      "Reject bad public values: 1 < Y < p − 1 on a clock, and an all-zero result for X25519.",
      "A man in the middle can swap public values, so the exchange needs a signature or another way to authenticate it.",
      "Fresh keys per connection give forward secrecy, and TLS 1.3 uses an exchange like this for every full handshake.",
      "Clocks need thousands of bits and X25519 needs 32 bytes. A hybrid with ML-KEM is the defence against quantum computers.",
    ],
    review: [
      {
        id: "no-raw",
        question: "You finish an X25519 exchange. What do you do with the 32 shared bytes?",
        options: [
          "Use them directly as an AES key",
          "Run them through HKDF with a label and both public values, and use the output",
          "Send them to the other side to check",
          "Hash them once with MD5",
        ],
        answer: 1,
        why: "The raw bytes are a curve coordinate with no label. A key derivation function makes a proper key tied to this exchange.",
      },
      {
        id: "mitm-fix",
        question: "How do you stop a man in the middle?",
        options: [
          "Use a bigger clock",
          "Authenticate the public values, for example with a signature checked against a certificate",
          "Send the secret twice",
          "Use a faster computer",
        ],
        answer: 1,
        why: "A bigger clock does nothing against someone who swaps the public values. Only proof of who sent each value does.",
      },
      {
        id: "fs-why",
        question: "Why do ephemeral keys give forward secrecy?",
        options: [
          "They are longer",
          "The session's secret is deleted, so a later theft of the long-term key cannot open recordings",
          "They are public",
          "They never change",
        ],
        answer: 1,
        why: "The long-term key only signs. Nothing that can reopen a past session is stored.",
      },
      {
        id: "zero-check",
        question: "An attacker sends 32 zero bytes as their X25519 public value. What should your code do?",
        options: [
          "Carry on, the result is just another key",
          "Abort, because the result is all zeros whatever your secret is",
          "Generate a new secret and try again with the same value",
          "Send the zeros back",
        ],
        answer: 1,
        why: "A small-order point makes the output all zeros, so the other party picked the key. RFC 9846 says to abort.",
      },
      {
        id: "hybrid",
        question: "Why does TLS combine X25519 with ML-KEM instead of switching to ML-KEM alone?",
        options: [
          "ML-KEM is faster",
          "An attacker has to break both, so the connection stays safe if either one fails",
          "X25519 is quantum safe already",
          "The keys are smaller",
        ],
        answer: 1,
        why: "ML-KEM resists quantum computers but is newer, and X25519 is well tested but falls to a quantum computer. Together they cover both worries.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["dh", "x25519"],
  exercises: ["public-value", "mod-pow", "agree", "order", "is-generator", "discrete-log", "check-public"],
  levels,
  glossary,
  references,
}
