import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  byte: { term: "Byte", definition: "One small number from 0 to 255. A message, a key or a signature on a computer is a row of bytes." },
  keypair: { term: "Key pair", definition: "A private key and the public key worked out from it. One makes signatures, the other checks them." },
  privatekey: { term: "Private key", definition: "The secret number only the signer holds. It makes signatures. If it leaks, anyone can sign as its owner." },
  publickey: { term: "Public key", definition: "The value worked out from the private key that is safe to share. It checks signatures but cannot make them." },
  mac: { term: "MAC", definition: "Message authentication code: a short tag made with a secret key shared by two people. Whoever can check it can also make it." },
  hash: { term: "Hash function", definition: "A function that boils any message down to a fixed-size fingerprint, so that nobody can find two messages with the same fingerprint." },
  nonce: { term: "Nonce", definition: "A \"number used once\". In a signature it is the secret number k chosen for one signature. Reusing it, or letting it be guessed, gives away the private key." },
  ecdsa: { term: "ECDSA", definition: "The Elliptic Curve Digital Signature Algorithm: a signature of two numbers (r, s) with s = k⁻¹(z + r·d). Widely used, and easy to get wrong because of the nonce." },
  rfc6979: { term: "RFC 6979", definition: "A standard recipe that derives the ECDSA nonce from the private key and the message with HMAC, so no random number generator is needed at signing time." },
  ed25519: { term: "Ed25519", definition: "A Schnorr-style signature on the Edwards25519 curve, specified in RFC 8032. 32-byte keys, 64-byte signatures, and a nonce derived from the key and message." },
  hex: { term: "Hex", definition: "Writing a byte as two characters from 0 to 9 and a to f, so a 64-byte signature is 128 characters." },
}

const references: Reference[] = [
  { title: "RFC 8032: Edwards-Curve Digital Signature Algorithm (EdDSA)", href: "https://www.rfc-editor.org/rfc/rfc8032", note: "Section 5.1.6 and 5.1.7 give signing and verifying for Ed25519, section 7.1 the test vectors this lesson reproduces." },
  { title: "RFC 6979: Deterministic Usage of DSA and ECDSA", href: "https://www.rfc-editor.org/rfc/rfc6979", note: "Section 3.2 is the nonce recipe, and appendix A.2.5 the P-256 values used in the nonce-reuse lab." },
  { title: "NIST FIPS 186-5: Digital Signature Standard (DSS)", href: "https://csrc.nist.gov/pubs/fips/186-5/final", note: "February 2023. The current standard for signatures; it covers ECDSA, RSA and EdDSA." },
  { title: "fail0verflow: Console Hacking 2010, PS3 Epic Fail (27C3 slides)", href: "https://fahrplan.events.ccc.de/congress/2010/Fahrplan/attachments/1780_27c3_console_hacking_2010.pdf", note: "The ECDSA slides show the algebra that recovers a private key from two signatures with the same nonce." },
  { title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards", href: "https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf", note: "Table 2: ECDSA, EdDSA and RSA signatures are deprecated after 2030 and disallowed after 2035." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a signature promises, why only one person can make it and anyone can check it, and how it differs from a MAC.",
    minutes: 12,
    learned: [
      "A paper signature is a promise that only you made it, anyone can check it and it belongs to this paper. A digital one has to be made from the message itself.",
      "A private key makes signatures and a public key checks them, so one person signs and everyone checks.",
      "A MAC uses one shared key, so the checker could have made the tag. A signature convinces a third person.",
      "Signing is not encrypting with the private key, and a long message is hashed first so a short fingerprint is signed.",
    ],
    review: [
      {
        id: "who-signs",
        question: "Which key makes a signature, and which checks it?",
        options: ["The public key makes it, the private key checks it", "The private key makes it, the public key checks it", "Both use the private key", "Both use the public key"],
        answer: 1,
        why: "The signer keeps the private key secret and makes signatures with it. The public key is safe to share, so everyone can check.",
      },
      {
        id: "mac-vs-sig",
        question: "Why can a signature convince a judge when a MAC tag cannot?",
        options: ["Signatures are longer", "The checker cannot have made the signature, because it needs the private key", "A judge trusts public keys more", "A MAC changes with time"],
        answer: 1,
        why: "With a MAC both people hold the key, so either could have made the tag. Only the signer holds the private key.",
      },
      {
        id: "tied-to-message",
        question: "You change one character of a signed message. What should the check do?",
        options: ["Still pass, because the key is the same", "Fail, because the signature is made from the exact message", "Fix the message", "Pass half the time on a real curve"],
        answer: 1,
        why: "A signature is a number worked out from the message. Another message needs another number.",
      },
      {
        id: "not-encryption",
        question: "Is signing the same as encrypting a hash with the private key?",
        options: ["Yes, always", "No: it only looks that way in textbook RSA, and a signature hides nothing", "Yes, but only for Ed25519", "No, because signatures are secret"],
        answer: 1,
        why: "Schnorr, ECDSA and Ed25519 have no decryption step, and a signature is sent beside a message that stays readable.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow commit, challenge and response on real numbers, and say why the challenge hashes R, the key and the message.",
    minutes: 14,
    learned: [
      "Schnorr: commit R = kG, challenge e = hash(R, Q, message), response s = k + e·d. The check is s·G = R + e·Q.",
      "The hash plays the verifier (Fiat–Shamir). R, Q and the message must all be in it, or a forgery opens.",
      "On a group of 19 points a blind guess passes 1 time in 19. On P-256 the chance is about 1 in 2²⁵⁶.",
      "ECDSA has the same ingredients with another shape, and deterministic nonces (RFC 6979, Ed25519) remove the need for a random generator at signing time.",
    ],
    review: [
      {
        id: "response",
        question: "In the lesson's example, k = 13, e = 14 and d = 9 on a clock of 19. What is s = k + e·d?",
        options: ["139", "6", "14", "0"],
        answer: 1,
        why: "13 + 14 × 9 = 139, and 139 is 7 laps of 19 (133) plus 6.",
      },
      {
        id: "why-r",
        question: "What does putting R in the challenge hash stop?",
        options: ["The verifier learning d", "A forger picking s first and then solving for an R that fits", "A message being read", "Nonce reuse"],
        answer: 1,
        why: "Without R, e is known before R. Pick s, compute e, set R = s·G − e·Q, and no key was needed.",
      },
      {
        id: "why-q",
        question: "What does putting the public key Q in the hash stop?",
        options: ["A signature for Q being turned into one for Q + t·G", "A message being altered", "The nonce repeating", "R being off the curve"],
        answer: 0,
        why: "Without Q in the hash, s + e·t is a valid response for the key Q + t·G. With Q hashed, e changes with the key.",
      },
      {
        id: "tiny-luck",
        question: "Why do random edits sometimes still pass on the tiny curve?",
        options: ["The hash is weak", "The group has only 19 points, so a blind guess is right about 1 time in 19", "Bob is not checking", "The nonce repeated"],
        answer: 1,
        why: "There are 342 possible (R, s) pairs and 18 pass. A real curve has about 2²⁵⁶ answers instead of 19.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the response, the check, a full sign and ECDSA's s, then read a working signer in five languages.",
    minutes: 13,
    learned: [
      "The response s = k + e·d is the one line that uses the secret.",
      "Verification computes both sides, s·G and R + e·Q, and compares whole points, and it checks that s is in range.",
      "Signing is commit plus response, and ECDSA's s needs the inverse of the nonce.",
      "A signer written for understanding is not for use: tiny curve, slow multiplication and an easy-to-break nonce.",
    ],
    review: [
      {
        id: "compare-points",
        question: "Why must the verifier compare both coordinates of s·G and R + e·Q?",
        options: ["A point and its mirror image share the same x", "Coordinates are random", "y is always 0", "It is faster"],
        answer: 0,
        why: "A mirror image has the same x and a different y. Comparing only x accepts signatures it should refuse.",
      },
      {
        id: "range",
        question: "On the tiny curve, why should a verifier refuse s = 25?",
        options: ["25 is odd", "s must be below the order 19, and 25 gives the same point as 6", "25 is not prime", "It cannot be hashed"],
        answer: 1,
        why: "19 hops reach zero, so s and s + 19 give the same s·G. Accepting both gives one signature two encodings.",
      },
      {
        id: "hash-order",
        question: "Genuine signatures all fail. Which bug is most likely?",
        options: ["The nonce is too large", "The verifier hashes R, Q and the message in a different order or encoding than the signer", "The curve is too small", "s was not wrapped round the clock"],
        answer: 1,
        why: "The two sides must feed the hash the same bytes. A different order gives a different challenge, so the equation never holds.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Sign with Ed25519 in real code, recover a private key from a reused nonce, and know what a signature does not prove.",
    minutes: 15,
    learned: [
      "Ed25519 is the usual choice for new systems: 32-byte keys, 64-byte signatures, a derived nonce and nothing to configure.",
      "Two signatures with the same nonce give away the private key with two lines of algebra, as it did for the PlayStation 3.",
      "ECDSA signatures are malleable ((r, n − s) also verifies), so accept only the low s. RSA signing uses PSS padding, not encryption in reverse.",
      "A signature does not prove freshness, who owns the key or that the key was safe. ECDSA, EdDSA and RSA are deprecated after 2030, with ML-DSA and SLH-DSA as replacements.",
    ],
    review: [
      {
        id: "nonce-reuse",
        question: "Two ECDSA signatures with the same private key share the same r. What does that mean?",
        options: ["They are copies", "The same nonce was used, so the private key can be computed", "The messages were equal", "Nothing"],
        answer: 1,
        why: "r comes from the nonce. Equal r means equal k, and subtracting the two s values leaves k, then d.",
      },
      {
        id: "malleable",
        question: "If (r, s) is a valid ECDSA signature, which other pair is valid without the key?",
        options: ["(r + 1, s)", "(r, n − s)", "(s, r)", "(r, s + 1)"],
        answer: 1,
        why: "(r, n − s) gives the mirror image of the same point, which has the same x. Fix it by accepting only the smaller s.",
      },
      {
        id: "freshness",
        question: "An attacker records a valid signed message and sends it again tomorrow. What stops it?",
        options: ["The signature expires on its own", "A counter, timestamp or challenge inside the signed data that the receiver checks", "A longer key", "A better hash"],
        answer: 1,
        why: "The signature still verifies. Freshness has to be part of what is signed and checked.",
      },
      {
        id: "choose",
        question: "You are designing a new system with no compatibility needs. Which signature do you pick in 2026?",
        options: ["Textbook RSA", "ECDSA with a random nonce you generate", "Ed25519", "A MAC"],
        answer: 2,
        why: "Ed25519 is small, fast, deterministic and hard to misuse. Plan for the post-quantum schemes (ML-DSA, SLH-DSA) too.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["schnorr", "ed25519"],
  exercises: ["response", "check-signature", "sign", "ecdsa-s", "recover-key", "low-s"],
  levels,
  glossary,
  references,
}
