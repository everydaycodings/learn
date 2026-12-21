import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  secret: { term: "Secret", definition: "The thing being protected. Here it is the number 1234, a stand-in for a key. A real key is 32 bytes." },
  share: { term: "Share", definition: "One person's piece. In Shamir's scheme it is a pair of numbers: a position x and a value y. One or two shares tell you nothing about the secret." },
  threshold: { term: "Threshold", definition: "How many shares are needed to rebuild the secret. 3-of-5 means five shares exist and any three rebuild it." },
  dealer: { term: "Dealer", definition: "The one who splits the secret and hands out the shares. The dealer sees the secret, so the dealer has to be trusted." },
  polynomial: { term: "Polynomial", definition: "A curve built from powers of x with fixed numbers in front, like 1234 + 90x + 55x². The biggest power is its degree. A polynomial of degree 2 is fixed by any 3 of its points." },
  clock: { term: "Clock arithmetic (modulo)", definition: "Counting on a clock of size p: after p − 1 you go back to 0. 2474 on a clock of 2087 is 387, the remainder after dividing by 2087." },
  prime: { term: "Prime", definition: "A whole number above 1 that only 1 and itself divide into. 2087 is prime. On a clock with a prime size, every number except 0 can be divided by." },
  inverse: { term: "Inverse", definition: "On a clock, the number that multiplies with a to give 1. It plays the part of dividing by a. On a clock of prime size p it is a to the power p − 2." },
  lagrange: { term: "Lagrange interpolation", definition: "The recipe that finds the one curve through a set of points. To find its value at x = 0, give each point a weight that depends only on the x values, then add up weight × y." },
  field: { term: "Field", definition: "A set of numbers where you can add, subtract, multiply and divide (except by 0) and stay inside the set. Clock arithmetic with a prime size is a field. So is GF(256)." },
  gf256: { term: "GF(256)", definition: "A field whose 256 elements are the bytes. Adding is XOR. Multiplying is shift-and-add with a reduction by 0x1b, the same arithmetic AES uses. Every byte except 0 has an inverse." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The number 1234 is 04d2." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applying the same number twice gives the original back." },
  perfect: { term: "Perfect secrecy", definition: "Nothing is learned, however much computing power the attacker has, because the information is simply not there. Two shares of a 3-of-5 split have it." },
  hash: { term: "Hash", definition: "A fixed-size fingerprint of any data, such as the 32 bytes SHA-256 gives. The same data gives the same fingerprint, a changed bit gives a completely different one, and nobody can run it backwards." },
  commitment: { term: "Commitment", definition: "A public value, often a hash, that pins something down without showing it. A holder can later check a share against it." },
  vss: { term: "Verifiable secret sharing", definition: "Secret sharing where the dealer also publishes commitments, so each holder can check that their share lies on the one curve the dealer committed to." },
  hmac: { term: "HMAC", definition: "A hash mixed with a key, used as a check value that only a holder of the key can produce." },
}

const references: Reference[] = [
  {
    title: "Adi Shamir, How to share a secret, Communications of the ACM 22(11), November 1979, pp. 612 to 613",
    href: "https://web.mit.edu/6.857/OldStuff/Fall03/ref/Shamir-HowToShareASecret.pdf",
    note: "The original. A (k, n) scheme from a polynomial, a prime bigger than both the secret and n, and the 462 locks and 252 keys that the lock-based answer needs for 6 of 11.",
  },
  {
    title: "SLIP-0039: Shamir's Secret-Sharing for Mnemonic Codes",
    href: "https://github.com/satoshilabs/slips/blob/master/slip-0039.md",
    note: "A real standard: GF(256) with the Rijndael polynomial, a digest share that checks the recovered secret, and a two-level scheme of groups.",
  },
  {
    title: "HashiCorp Vault, shamir/shamir.go",
    href: "https://raw.githubusercontent.com/hashicorp/vault/main/shamir/shamir.go",
    note: "A working implementation: byte by byte over GF(2^8), the x value stored as the last byte of each share, and a Combine that does not know the threshold.",
  },
  {
    title: "IANA, Root Zone KSK Operator: KSK Key Management Policy v3.8",
    href: "https://www.iana.org/dnssec/procedures/ksk-operator/KSK_Key_Management_Policy_v3.8.pdf",
    note: "Section 5.4 exports the storage master key with a five-of-seven threshold secret sharing scheme, and section 5.10 activates the root signing key with three of seven officers.",
  },
  {
    title: "RFC 9591: The Flexible Round-Optimized Schnorr Threshold (FROST) Protocol",
    href: "https://www.rfc-editor.org/rfc/rfc9591.html",
    note: "Threshold signatures, plus Appendix C with Shamir sharing and Feldman's verifiable secret sharing check, and the duties of a trusted dealer.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a secret can be split so that any three of five people rebuild it and two learn nothing.",
    minutes: 12,
    learned: [
      "One key in one person's hands is a single point of failure, and five copies are five chances to leak.",
      "Cutting a number into pieces leaks, and an XOR split needs every piece, so a few missing people lose the secret.",
      "Two points do not fix a curve with a bend: one curve fits for every possible height at the left edge. Three points fix exactly one.",
      "So the secret is that height, and each person holds one point: three rebuild it, two fit every secret.",
    ],
    review: [
      {
        id: "halves",
        question: "You cut the code 1234 into 12 and 34 and give one half to each of two people. What does the holder of 12 know?",
        options: ["Nothing at all", "The first two digits, so only 100 codes of the 10,000 are left", "The whole code", "The sum of the digits"],
        answer: 1,
        why: "A piece of the number is a piece of the information. Only the last two digits are unknown, which leaves 100 guesses from 00 to 99.",
      },
      {
        id: "xor-two",
        question: "A secret is split with XOR into three shares, and two people meet. What do they learn?",
        options: [
          "Two thirds of the secret",
          "Nothing: for any secret they might guess, a third share exists that would complete it",
          "The secret, because XOR can be undone",
          "Whether the third share is large",
        ],
        answer: 1,
        why: "With shares 9f3a and 62c1, the secret ab12 would need the third share 56e9, and every other secret needs its own third share. Every secret fits, so nothing is learned.",
      },
      {
        id: "groups",
        question: "You build 3-of-5 from XOR alone, with one 3-way split for each group of three people. How many splits is that?",
        options: ["3", "5", "10", "15"],
        answer: 2,
        why: "There are 10 groups of three among five people, and each person is in 6 of them. For 10 of 20 it would be 184,756 splits.",
      },
      {
        id: "two-points",
        question: "You know two points that a curve c + b·x + a·x² passes through. How many such curves are there?",
        options: ["Exactly one", "None", "One for every possible height c at x = 0", "Two"],
        answer: 2,
        why: "Pick any height at x = 0. Together with the two points that makes three points, and three points fix exactly one curve of this kind. So each height has its own curve.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow 1234 through the real scheme: the clock, the five shares, a rebuild by hand, and why two shares fit every secret.",
    minutes: 14,
    learned: [
      "The curve is 1234 + 90x + 55x², worked out on a clock of 2087. Person x holds the pair (x, f(x)).",
      "Ordinary numbers leak: two shares rule out secrets, so the numbers must wrap around a clock.",
      "The clock size must be prime so that every non-zero number has an inverse and dividing is possible.",
      "Lagrange weights give the value at x = 0: for shares 1, 2, 3 they are 3, −3 and 1.",
      "Two shares fit all 2087 secrets, each by exactly one curve, so none is likelier than another.",
    ],
    review: [
      {
        id: "prime-bigger-than-n",
        question: "Why must the clock be bigger than the number of people?",
        options: [
          "So the shares look longer",
          "Every person needs their own x between 1 and p − 1, and on a clock of 5 the fifth person would sit at x = 0, which is the secret",
          "To make the weights negative",
          "It does not matter",
        ],
        answer: 1,
        why: "x values are positions on the clock. Position 0 gives the secret itself, and positions repeat after p, so with p people or more two of them would share a position or one would sit at 0.",
      },
      {
        id: "off-by-one",
        question: "Ana, Ben and Cy rebuild with weights 3, −3 and 1. Ana's share is wrong by +1. How far off is the rebuilt number?",
        options: ["It is exactly right", "By 1", "By 3", "By 1234"],
        answer: 2,
        why: "The answer is the sum of weight × y, so a change of 1 in Ana's y changes it by her weight, 3. The rebuilt number is 1237 and nothing says it is wrong.",
      },
      {
        id: "integers-leak",
        question: "Why does secret sharing with ordinary numbers and no clock leak?",
        options: [
          "Ordinary numbers cannot be added",
          "A share is never below the secret and grows with it, so shares rule out secrets: two of them leave 86 of 2087",
          "The curve would have the wrong degree",
          "It leaks only when the secret is even",
        ],
        answer: 1,
        why: "With no wrap, f(1) = secret + a1 + a2 is at least the secret. The clock hides this: all 2087 secrets stay possible.",
      },
      {
        id: "two-fit",
        question: "Ana and Ben hold shares 1 and 2 of a 3-of-5 split on a clock of 2087. How many of the 2087 possible secrets fit?",
        options: ["1, the real one", "All 2087", "About half", "86"],
        answer: 1,
        why: "For every candidate secret there is exactly one curve through it and the two shares. We tried all 2087 and every one fits.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the split and the rebuild yourself, then do the same over bytes with GF(256).",
    minutes: 15,
    learned: [
      "You wrote evaluate, make-shares, the inverse, the rebuild and the checks that refuse bad shares.",
      "A function that returns a number for two shares returns a wrong number and says nothing, so the rebuild must know the threshold.",
      "Real keys are bytes, so real tools split each byte over GF(256): add is XOR and multiply is shift, add and reduce by 0x1b.",
      "The listing prints the same lines in five languages, and refuses empty input, threshold 1, threshold above n, duplicate x and x = 0.",
    ],
    review: [
      {
        id: "inverse-power",
        question: "On a clock of prime size p, which number is the inverse of a?",
        options: ["p − a", "a to the power p − 1", "a to the power p − 2", "1 / a as a decimal"],
        answer: 2,
        why: "a to the power p − 1 is always 1, so one multiplication fewer, a to the power p − 2, is the number that multiplies with a to give 1. p − a is the opposite, which adds to a to give 0.",
      },
      {
        id: "start-at-one",
        question: "Why do shares start at x = 1?",
        options: [
          "x = 0 is not a number",
          "The curve at x = 0 is the secret, so a share at x = 0 would be the secret",
          "Python counts from 1",
          "The weights would be negative",
        ],
        answer: 1,
        why: "f(0) is the constant term, the secret itself. A rebuild must also refuse any share with x = 0.",
      },
      {
        id: "gf-add",
        question: "In GF(256), what is 0x57 + 0x57?",
        options: ["0xae", "0x00", "0x57", "0x1b"],
        answer: 1,
        why: "Adding is XOR, and a number XORed with itself is 0. Every byte is its own opposite, so subtracting is XOR too.",
      },
      {
        id: "too-few",
        question: "Your rebuild function is given two shares of a 3-of-5 split and returns a number. What is wrong?",
        options: [
          "Nothing, two shares are enough for Lagrange",
          "It does not know the threshold, so it returned a wrong number without a warning",
          "The prime is too small",
          "The shares were sorted",
        ],
        answer: 1,
        why: "Any two points fit a line, so the arithmetic works and gives 1124 for our two shares. The function has to know k and refuse.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Split a real 32-byte key with checks, say exactly what the checks do and do not catch, and answer the interview questions.",
    minutes: 14,
    learned: [
      "Vault, SLIP-0039 and the DNSSEC root ceremony all use Shamir sharing, byte by byte over GF(256) in the first two.",
      "A hash of each share catches a changed share and names it, but it ends perfect secrecy and cannot catch a dealer who cheats.",
      "Pitfalls: a share at x = 0, reusing random numbers across secrets, too few shares accepted silently, no integrity check, and trusting the dealer.",
      "Verifiable secret sharing lets each holder check their share against public commitments. It does not remove the dealer.",
      "Threshold signatures sign without ever rebuilding the key in one place.",
    ],
    review: [
      {
        id: "commit-entropy",
        question: "Why is publishing a hash of each share fine for a random 32-byte key but not for a 4-digit code?",
        options: [
          "Hashes of numbers are always unsafe",
          "An attacker with k − 1 shares can guess a secret, work out the share it implies and compare hashes, which is easy for 10,000 codes and impossible for 2^256 keys",
          "Four digits do not fit in a hash",
          "It is safe for both",
        ],
        answer: 1,
        why: "In the lab, a hash of one share let two shares find 1234 in 1235 guesses. For a 32-byte random key the search is 2^256 guesses, which no one can run.",
      },
      {
        id: "reuse",
        question: "A dealer splits two secrets with the same random numbers. What does one share from each split give away?",
        options: ["Nothing", "The difference of the two secrets", "Both secrets", "The random numbers"],
        answer: 1,
        why: "The curves differ only in the constant term, so the two y values at the same x differ by exactly the difference of the secrets: 1379 − 922 is 457, and 1234 − 777 is 457.",
      },
      {
        id: "vss",
        question: "What does verifiable secret sharing add?",
        options: [
          "It hides the secret from the dealer",
          "Each holder can check that their share lies on the one curve the dealer committed to",
          "It makes any two shares enough",
          "It encrypts the shares",
        ],
        answer: 1,
        why: "The dealer publishes commitments to the coefficients, and each holder checks their share against them. The dealer still sees the secret.",
      },
      {
        id: "threshold-signature",
        question: "What is different about a threshold signature compared with sharing a key and rebuilding it to sign?",
        options: [
          "It needs more people",
          "The key is never put back together: each signer uses only its own share",
          "It does not need a key",
          "It signs without any hash",
        ],
        answer: 1,
        why: "After rebuilding, the whole key sits in one place for a moment, and whoever runs the rebuild can keep it. In FROST each participant uses its own share to produce a piece of the signature.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["shamir", "bytesplit"],
  exercises: ["evaluate", "make-shares", "inverse", "rebuild", "check-shares", "gf-mul"],
  levels,
  glossary,
  references,
}
