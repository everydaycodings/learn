import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  curve: { term: "Elliptic curve", definition: "The set of points (x, y) that satisfy an equation of the form y² = x³ + ax + b. It is not an ellipse: the name comes from a much older piece of maths. Drawn over the ordinary numbers it is a smooth curve with a mirror line along the x-axis." },
  generator: { term: "Generator (G)", definition: "The agreed starting point everyone uses. Adding G to itself again and again visits every point of the group." },
  infinity: { term: "Point at infinity", definition: "The extra point that acts as zero: adding it to any point changes nothing. A point plus its mirror image gives it. It has no x and y, and is written ∞ or null." },
  tangent: { term: "Tangent", definition: "The straight line that touches a curve at one point and follows its direction there. Adding a point to itself uses the tangent at that point." },
  slope: { term: "Slope", definition: "How steep a line is: how far it rises for each step to the right. For a line through two points it is rise divided by run." },
  modulo: { term: "Modulo (mod)", definition: "Clock arithmetic: a mod n is the remainder after dividing by n, so the numbers wrap round from n − 1 back to 0." },
  prime: { term: "Prime", definition: "A whole number above 1 that only 1 and itself divide into, such as 17. On a clock with a prime number of hours, every number except 0 can be divided by." },
  inverse: { term: "Modular inverse", definition: "On a clock, the number that undoes multiplying by a: the x with a × x ≡ 1. This is how division is done. On the clock of 17 the inverse of 2 is 9, because 2 × 9 = 18, which is 1." },
  field: { term: "Finite field", definition: "A fixed set of numbers on which you can add, subtract, multiply and divide, and always stay inside the set. The numbers 0 to 16 on a clock of 17 form one." },
  group: { term: "Group", definition: "A set with an addition that always stays inside the set, has a zero, and lets you undo any addition. The points of an elliptic curve, with the point at infinity as zero, form one." },
  order: { term: "Order", definition: "How many hops it takes to get back to zero. The order of G is the smallest n with n·G = ∞. On the tiny curve it is 19; on P-256 it is a 256-bit number." },
  scalar: { term: "Scalar", definition: "A plain number that multiplies a point. In k·G, the k is the scalar. A private key is a scalar." },
  privatekey: { term: "Private key", definition: "A secret whole number d: how many times the generator was hopped." },
  publickey: { term: "Public key", definition: "A point Q = d·G: where the hops landed. Safe to share, because finding d from Q means solving the discrete logarithm problem." },
  dlog: { term: "Discrete logarithm problem", definition: "Given G and Q = d·G, find d. On a well-chosen curve with a 256-bit group no known method comes near feasible." },
  ecdh: { term: "ECDH", definition: "Elliptic-curve Diffie–Hellman. Two people each pick a private number, swap the points it makes, and each hops the other's point their own number of times. Both land on the same point, which only they can compute." },
  ecc: { term: "ECC", definition: "Elliptic-curve cryptography: cryptography built on hopping a point round an elliptic curve over a finite field." },
  rsa: { term: "RSA", definition: "The older public-key system built on the difficulty of factoring a big number into primes. It needs keys of 2048 bits or more." },
  p256: { term: "P-256", definition: "The 256-bit curve y² = x³ − 3x + b over a 256-bit prime, standardised by NIST (the US standards body). Also called secp256r1 and prime256v1." },
  curve25519: { term: "Curve25519", definition: "A curve over the prime 2²⁵⁵ − 19, designed for fast, hard-to-get-wrong key agreement. Used as X25519. It has its own point format, so it is not written the way the lesson's curves are." },
  secp256k1: { term: "secp256k1", definition: "The curve y² = x³ + 7 over a 256-bit prime, used by Bitcoin." },
  invalidcurve: { term: "Invalid-curve attack", definition: "An attack in which someone sends a point that is not on the agreed curve. The addition formulas never use b, so the victim computes on another, weaker curve and leaks pieces of the private key." },
  validation: { term: "Public-key validation", definition: "Checking that a received point is not infinity, has coordinates in range, satisfies the curve equation, and has the right order. Skipping it is a security bug." },
  constanttime: { term: "Constant time", definition: "Code whose running time and memory use do not depend on secret values. Without it, an observer can sometimes read a secret from timing." },
  ladder: { term: "Montgomery ladder", definition: "A way to multiply a point by a scalar that does the same two operations for every bit, whether the bit is 0 or 1, so its work reveals nothing about the scalar." },
  kdf: { term: "KDF", definition: "A key derivation function: turns a shared secret into one or more proper keys. The raw output of key agreement should always go through one." },
  quantum: { term: "Quantum computer", definition: "A computer built on quantum physics. A large one could run Shor's algorithm, which solves the discrete logarithm problem on elliptic curves quickly. Machines that large do not exist yet." },
}

const references: Reference[] = [
  {
    title: "RFC 5903: Elliptic Curve Groups modulo a Prime (ECP Groups) for IKE and IKEv2",
    href: "https://www.rfc-editor.org/rfc/rfc5903",
    note: "Gives the P-256 numbers and, in section 8.1, the key-agreement test values that this lesson's code reproduces.",
  },
  {
    title: "NIST SP 800-57 Part 1 Rev. 5: Recommendation for Key Management",
    href: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf",
    note: "Table 2 in section 5.6.1 lists which RSA and elliptic-curve key sizes give the same strength: 3072 bits against 256 at 128-bit strength.",
  },
  {
    title: "NIST SP 800-56A Rev. 3: Pair-Wise Key-Establishment Using Discrete Logarithm Cryptography",
    href: "https://csrc.nist.gov/pubs/sp/800/56/a/r3/final",
    note: "Section 5.6.2.3.3 lists the checks a received elliptic-curve public key must pass.",
  },
  {
    title: "RFC 7748: Elliptic Curves for Security (Curve25519 and Curve448)",
    href: "https://www.rfc-editor.org/rfc/rfc7748",
    note: "Defines X25519, the Montgomery ladder, and why it runs the same steps for every key.",
  },
  {
    title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards",
    href: "https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf",
    note: "The plan to deprecate quantum-vulnerable public-key cryptography after 2030 and disallow it after 2035.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain the point-adding game on a curve, and why hopping forward is easy but counting the hops back is not.",
    minutes: 12,
    learned: [
      "You add two points by drawing a line through them, finding where it meets the curve a third time, and flipping that point over the x-axis.",
      "Adding a point to itself uses the tangent line, and a point plus its mirror image is the point at infinity, the zero of this arithmetic.",
      "Adding the same point again and again makes a trail of hops, and doubling gets to a far-off hop in a handful of steps.",
      "Going back is the hard direction: that one-way street is what a private key (how many hops) and a public key (where you land) are built on.",
    ],
    review: [
      {
        id: "add-rule",
        question: "How do you add two points P and Q on the curve?",
        options: [
          "Add their x values and their y values",
          "Draw the line through them, find where it meets the curve again, and reflect that point over the x-axis",
          "Take the midpoint of P and Q",
          "Draw the line through them and use the third crossing as is",
        ],
        answer: 1,
        why: "The third crossing alone would not make addition work: the reflection is what makes P + Q + (the third point) come out as zero, and it is the part that is easy to forget.",
      },
      {
        id: "double",
        question: "What is the line you draw when you add a point to itself?",
        options: ["A horizontal line", "A vertical line", "The tangent at that point", "There is no such sum"],
        answer: 2,
        why: "Two points that are almost the same give a line that almost touches the curve there. In the limit it is the tangent, so that is the line to use.",
      },
      {
        id: "doubling-speed",
        question: "Why can you reach the 1,000th hop in about ten doublings plus a few additions, instead of 999 additions?",
        options: [
          "Each hop is faster than the one before",
          "Doubling a point gives every second hop at once, and 1,000 needs only about ten such doublings",
          "The curve repeats every ten hops",
          "A computer can do 999 additions in one step",
        ],
        answer: 1,
        why: "P + P is the 2nd hop, doubling that is the 4th, then the 8th, and so on. Each doubling doubles the distance, so ten doublings reach 1,024, and a few extra additions fill in the gap.",
      },
      {
        id: "one-way",
        question: "Which direction is the hard one?",
        options: [
          "Finding the point you land on after k hops",
          "Finding k from the point you landed on",
          "Both are equally hard",
          "Neither is hard",
        ],
        answer: 1,
        why: "Forward takes a few dozen steps with doubling. Back means trying hop counts until one lands on the point, and nobody knows a method that is far faster for a well-chosen large curve.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Do the adding on a clock of 17 with real numbers, and follow two people to the same secret point.",
    minutes: 14,
    learned: [
      "Real software works on a clock: all numbers wrap round at a prime p, so the curve becomes a scatter of dots and every hop is exact.",
      "The slope is rise over run, tangent for a point added to itself, and division means multiplying by the modular inverse.",
      "The tiny curve has 18 dots plus the point at infinity, 19 in all, and 19 hops from G come back to zero. That count is the order.",
      "A private key is a number d, a public key is the point d·G, and two people reach the same point because (a·b)G = (b·a)G.",
    ],
    review: [
      {
        id: "clock-times",
        question: "On a clock of 17, what is the inverse of 2?",
        options: ["8", "9", "15", "There is none"],
        answer: 1,
        why: "2 × 9 = 18, and 18 is 1 on a clock of 17. So multiplying by 9 undoes multiplying by 2, which is what dividing by 2 means here.",
      },
      {
        id: "mirror-clock",
        question: "On the tiny curve, G is (5, 1). Which point added to G gives the point at infinity?",
        options: ["(1, 5)", "(5, 16)", "(12, 1)", "(5, 17)"],
        answer: 1,
        why: "The partner is the mirror image: same x, and y becomes 17 − 1 = 16, because 1 + 16 is 0 on the clock. It is 18G, one hop short of the full 19.",
      },
      {
        id: "order",
        question: "The tiny curve has 18 dots plus the point at infinity. What follows for hopping from G?",
        options: [
          "G, 2G, ... 18G are all different, and 19G is the point at infinity",
          "The hops repeat after 9",
          "Only half of the dots can be reached",
          "The hops never repeat",
        ],
        answer: 0,
        why: "A group of 19, a prime, has no smaller groups inside it, so every dot except infinity reaches all the others. 19 hops return to zero, and 19 is the order.",
      },
      {
        id: "shared-point",
        question: "Alice's private key is 5 and Bob's is 3. Which point do they both end up with?",
        options: ["8G", "2G", "15G, which is (3, 16)", "The point at infinity"],
        answer: 2,
        why: "Alice hops Bob's point 5 times, which is 5 × 3 = 15 hops of G in all. Bob hops Alice's point 3 times: 3 × 5 = 15. They land on 15G = (3, 16) without ever sending 5, 3 or 15.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the arithmetic from scratch on the tiny curve, double and add included, and crack its key.",
    minutes: 15,
    learned: [
      "You wrote the modular inverse, the slope, point addition and double-and-add, and checked them against the tiny curve.",
      "The special cases matter: infinity as a zero, a point plus its mirror image, and the tangent for a point added to itself.",
      "Double-and-add reaches k·G in about two steps per bit of k, which is why a 256-bit key takes hundreds of steps, not 2²⁵⁶.",
      "Hopping one at a time to find a key works on 19 dots and is hopeless on 2²⁵⁶. Your own code is for learning, never for shipping.",
    ],
    review: [
      {
        id: "bits-13",
        question: "13 is 1101 in binary. How many doublings does double-and-add do for 13·G?",
        options: ["3", "4", "12", "13"],
        answer: 1,
        why: "One doubling per bit, and 1101 has four bits. The three 1 bits each add one more G.",
      },
      {
        id: "infinity-bug",
        question: "Your add function works for most pairs but crashes when you hop to the 19th point. What did you forget?",
        options: [
          "The point at infinity: a point plus its mirror image has no slope, so it must return infinity",
          "To take the square root",
          "To try a bigger prime",
          "To sort the points",
        ],
        answer: 0,
        why: "18G and G are mirror images, so the line between them is vertical and there is no slope. That case must return infinity before any division happens.",
      },
      {
        id: "tangent-bug",
        question: "G + G gives a nonsense point when you use (y2 − y1) ÷ (x2 − x1). Why?",
        options: [
          "The run is 0 and 0 has no inverse. A point added to itself needs the tangent slope (3x² + a) ÷ 2y",
          "G is too small",
          "The clock is too small",
          "Subtraction does not work on a clock",
        ],
        answer: 0,
        why: "Both points have the same x, so the run is 0. The slope of the tangent comes from the curve's equation instead.",
      },
      {
        id: "ship-own-ecc",
        question: "Your curve code gets every test right. Why still not ship it?",
        options: [
          "It is correct but its running time depends on the secret bits, it uses slow arithmetic, and it checks nothing it is sent",
          "Python cannot do elliptic curves",
          "Real curves use a different equation",
          "Tests prove nothing",
        ],
        answer: 0,
        why: "Correct output is the easy part. Real libraries run in constant time, use fast field arithmetic, validate every point and have been reviewed for years.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Agree a key on P-256 with a real library, validate points, and answer the usual interview questions.",
    minutes: 14,
    learned: [
      "Use a library and a standard curve: P-256 or X25519 for key agreement, and never your own parameters.",
      "Run the shared point through a key-derivation function, and reject any public key that is off the curve or has the wrong order.",
      "An elliptic-curve key is about a twelfth of the size of an RSA key of the same strength: 256 bits against 3072.",
      "A large quantum computer would break elliptic curves, so NIST plans to retire them after 2030 to 2035, in favour of lattice-based schemes.",
    ],
    review: [
      {
        id: "key-size",
        question: "At 128-bit strength, how big is an RSA key next to an elliptic-curve key, according to NIST SP 800-57?",
        options: ["3072 bits against 256 bits", "256 bits against 3072 bits", "Both are 256 bits", "2048 bits against 2048 bits"],
        answer: 0,
        why: "NIST's comparison table pairs RSA keys of 3072 bits with curves of 256 to 383 bits for 128-bit strength, so the curve key is about a twelfth the size.",
      },
      {
        id: "invalid-curve",
        question: "A server multiplies any point it receives by its private key and returns the result. What attack follows?",
        options: [
          "An attacker sends points of small order from another curve and learns the key piece by piece",
          "None, because the secret never leaves the server",
          "The attacker can only slow the server down",
          "The attacker learns the curve's prime",
        ],
        answer: 0,
        why: "The addition formulas do not use b, so a point on a different curve is processed without complaint. Its small order means the answer gives away the key modulo that order, and a few such points reveal all of it.",
      },
      {
        id: "raw-secret",
        question: "What should you do with the x coordinate that ECDH gives you?",
        options: [
          "Use it directly as an AES key",
          "Feed it into a key derivation function, together with context, and use the result",
          "Send it to the other side to check",
          "Hash it with MD5",
        ],
        answer: 1,
        why: "The x coordinate is not uniformly random, and it is the same every time for the same pair of keys. A KDF turns it into proper keys and binds them to the session.",
      },
      {
        id: "quantum",
        question: "Why do elliptic curves not survive a large quantum computer?",
        options: [
          "Shor's algorithm solves the discrete logarithm problem in a way that breaks them, so keys cannot simply be made longer enough",
          "Quantum computers hop faster, but a 512-bit key fixes that",
          "They do survive, since the curve equation is secret",
          "Because P-256 is a NIST curve",
        ],
        answer: 0,
        why: "A big enough quantum machine finds the hop count d from d·G directly. Longer keys help only a little, so the fix is a different kind of maths, such as lattices.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["ecc", "ecdh"],
  exercises: ["inverse", "slope", "add-points", "on-curve", "multiply", "find-key"],
  levels,
  glossary,
  references,
}
