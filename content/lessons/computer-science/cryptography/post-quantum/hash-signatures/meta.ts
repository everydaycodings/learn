import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  signature: { term: "Digital signature", definition: "A value only the owner of a private key can produce for a given message, which anyone with the public key can check. It shows who made the message and that it was not changed." },
  shor: { term: "Shor's algorithm", definition: "A quantum method that factors big numbers and solves discrete logarithms quickly. A large enough quantum computer could use it to work out a private key from an RSA, ECDSA or Ed25519 public key, and then forge any signature." },
  grover: { term: "Grover's algorithm", definition: "A quantum way to search a list in about the square root of the usual number of steps. Finding the input of a 256-bit hash by search takes about 2^256 steps on an ordinary computer and about 2^128 with Grover, which is still out of reach." },
  hash: { term: "Hash function", definition: "A function that turns any message into a short fixed-size fingerprint, here 32 bytes from SHA-256. The same message always gives the same fingerprint, and nobody knows how to go backwards from a fingerprint to a message." },
  digest: { term: "Digest", definition: "The fingerprint a hash function gives for a message. A signature signs the digest, not the whole message." },
  preimage: { term: "Preimage", definition: "An input that a hash turns into a given output. Hash signatures stay safe as long as nobody can find a preimage of a public hash." },
  onetime: { term: "One-time signature", definition: "A signature scheme where each key may sign only one message. Signing a second message gives away more of the secret key." },
  lamport: { term: "Lamport signature", definition: "A one-time signature made only from a hash function. The key has two secrets for each bit of the digest, and the signature shows one of each pair." },
  winternitz: { term: "Winternitz chain", definition: "A secret hashed over and over, so that one chain can sign a whole digit, not a single bit. The signer shows a point on the chain and the verifier hashes the rest of the way to the public end." },
  checksum: { term: "Checksum (Winternitz)", definition: "Extra digits that add up how far each message digit is from the top of its chain. Anyone can hash a shown value forward, which raises a digit. The checksum goes down when a digit goes up, and nobody can hash backwards, so a raised digit cannot be signed." },
  merkle: { term: "Merkle tree", definition: "A tree of hashes in which each parent is the hash of its two children, so the one hash at the top, the root, stands for everything below." },
  stateful: { term: "Stateful signature", definition: "A scheme where the signer must remember which one-time keys are used, and never use one twice. LMS and XMSS are stateful." },
  stateless: { term: "Stateless signature", definition: "A scheme where the signer remembers nothing between signatures. SLH-DSA picks a one-time or few-time key from a huge tree at random for each message, so a repeat is overwhelmingly unlikely." },
  fors: { term: "FORS (forest of random subsets)", definition: "A few-time signature used inside SLH-DSA. It signs by revealing one leaf in each of several trees, so a key that signs a few messages still keeps the chance of a forgery tiny." },
  hypertree: { term: "Hypertree", definition: "A tree of trees: the top tree signs the roots of the trees below it, layer by layer, and the bottom trees sign messages. SLH-DSA uses it to hold about 2^63 to 2^68 keys under one public key." },
  slhdsa: { term: "SLH-DSA", definition: "Stateless Hash-Based Digital Signature Algorithm, the standard in FIPS 205 (August 2024). It grew out of SPHINCS+." },
  lms: { term: "LMS and XMSS", definition: "Two stateful hash-based signature schemes: Leighton-Micali Signatures (RFC 8554) and the eXtended Merkle Signature Scheme (RFC 8391). NIST approves both in SP 800-208." },
}

const references: Reference[] = [
  { title: "FIPS 205: Stateless Hash-Based Digital Signature Standard (NIST, August 2024)", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf", note: "The standard. Table 2 has the twelve parameter sets with their public key and signature sizes, and the limit of 2^64 signatures per key pair." },
  { title: "NIST SP 800-208: Recommendation for Stateful Hash-Based Signature Schemes (October 2020)", href: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-208.pdf", note: "Approves LMS, HSS, XMSS and XMSS^MT, explains why state must be kept safe, and requires key and signature generation in hardware modules." },
  { title: "RFC 8554: Leighton-Micali Hash-Based Signatures", href: "https://www.rfc-editor.org/rfc/rfc8554.html", note: "LMS and its Winternitz one-time signature LM-OTS. Table 1 lists the chain counts and signature sizes; the text says a one-time key must never sign twice." },
  { title: "RFC 8391: XMSS: eXtended Merkle Signature Scheme", href: "https://www.rfc-editor.org/rfc/rfc8391.html", note: "WOTS+ with the checksum and the chain count len = len1 + len2, and the sizes of the XMSS parameter sets." },
  { title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards (final, October 2026)", href: "https://doi.org/10.6028/NIST.IR.8547", note: "ECDSA, EdDSA and RSA signatures are deprecated after 2030 and disallowed after 2035. Table 3 lists SLH-DSA, LMS and XMSS among the post-quantum signatures." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a signature can be made from a hash function alone, and why that survives a quantum computer.",
    minutes: 12,
    learned: [
      "A large quantum computer running Shor's algorithm could work out the private key from an RSA, ECDSA or Ed25519 public key and forge any signature.",
      "Grover's algorithm only weakens a hash: finding the input of a 256-bit hash takes about 2^128 steps instead of 2^256, which is still out of reach.",
      "A Lamport key has two secrets for each bit of the digest. The public key is the hash of every secret.",
      "To sign, show one secret per bit. To verify, hash each shown secret and look for it in the public key.",
      "Change the message and some bits change, so the verifier needs secrets that were never shown.",
    ],
    review: [
      { id: "shor", question: "What does Shor's algorithm let a large quantum computer do to RSA and ECDSA signatures?", options: ["Compute the private key from the public key, then sign anything", "Guess a signature with the right hash", "Search for a hash collision in half the time", "Nothing: signatures are not affected"], answer: 0, why: "Both rest on factoring or discrete logarithms, which Shor's algorithm solves quickly. Whoever recovers the private key can forge every signature." },
      { id: "grover", question: "What does Grover's algorithm do to the search for the input of a 256-bit hash?", options: ["Cuts about 2^256 steps to about 2^128, which is still out of reach", "Makes it easy", "Does nothing", "Cuts 2^256 to 2^255"], answer: 0, why: "Grover gives a square-root speed-up. The square root of 2^256 is 2^128, a number with 39 digits." },
      { id: "pair", question: "Why does a Lamport key have two secrets for each bit position?", options: ["One for a 0 and one for a 1, so the signer can show the one that matches", "One to sign and one to verify", "One is a backup", "It doubles the security"], answer: 0, why: "The signature shows the secret that belongs to each bit's value. The other secret stays hidden, which is what stops a forger from signing a different bit." },
      { id: "tamper", question: "A message is changed after signing and one bit of its digest flips. Why does the verifier notice?", options: ["That position needs the other secret of its pair, which was never shown", "The hash is longer", "The public key changes", "Hashes are random"], answer: 0, why: "The signature holds the secret for the old bit. The verifier hashes it and compares it with the public hash for the new bit, and the two do not match." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a Lamport signature, count what a second signature leaks, and see how chains and trees make it practical.",
    minutes: 13,
    learned: [
      "A Lamport key may sign once. After two messages the attacker holds both secrets at every position where the digests differ.",
      "With d differing positions the attacker can sign 2^d digests. On a full 256-bit key a forgery costs about 2^106 hashes after two signatures and about 2^24 after four.",
      "A Winternitz chain signs a digit by showing a point on a hash chain. A checksum stops anyone from raising a digit.",
      "A chain of 16 values signs 4 bits: 67 chains instead of 512 secrets, and a signature of 2,144 bytes instead of 8,192.",
      "A Merkle tree turns many one-time keys into one public key, the root. A signature carries the one-time signature, its public key and a path of sibling hashes.",
    ],
    review: [
      { id: "twice", question: "Two messages are signed with one Lamport key and their 8-bit digests differ in 5 positions. How many digests can the attacker now sign?", options: ["32", "5", "2", "256"], answer: 0, why: "A position where the digests differ shows both secrets, so the attacker can sign either bit there. The 5 choices multiply: 2 x 2 x 2 x 2 x 2 = 32. The other 3 positions stay fixed." },
      { id: "checksum", question: "Why does a Winternitz signature include a checksum?", options: ["Anyone can hash a shown value forward and claim a bigger digit, and the checksum then would have to go down, which needs a hash backwards", "To detect transmission errors", "To make the signature shorter", "To hide the secret"], answer: 0, why: "The checksum is the sum of how far each digit is from the top of its chain. Raising a digit lowers the checksum, and signing a lower checksum would need an earlier point on a chain." },
      { id: "path", question: "What does a signature from one leaf of a Merkle tree of one-time keys carry besides the one-time signature?", options: ["The one-time public key and the sibling hashes up to the root", "The whole tree", "The private key of the leaf", "Nothing: the root is enough"], answer: 0, why: "The verifier needs the leaf's public key to check the one-time signature, and the sibling hashes to climb from that leaf to the root it already knows." },
      { id: "side", question: "In a tree signature, who decides whether a sibling hash goes on the left or the right?", options: ["The index of the leaf, known to the verifier from the signature's position, never the sender's word for the order", "The sender", "A random choice", "The size of the hash"], answer: 0, why: "The index's bit at each level says if the leaf is a left or right child. If the sender could choose the order, they could build paths to the root that do not belong to the leaf." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the pieces of a Lamport signature and a tree of them, then run the same toy in five languages.",
    minutes: 14,
    learned: [
      "You wrote the bits of a digest, one secret per bit, verification, the count of signable digests, the climb to the root, and Winternitz digits with their checksum.",
      "Bit order matters: the first bit of the digest is the top bit of the first byte.",
      "A verifier refuses a signature of the wrong length, an index outside the tree and a path of the wrong length before it hashes anything.",
      "The signer must write its counter down before the signature leaves. A restored backup means a reused key, and a reused key means a forgery.",
      "The toy is not secure: 8-bit digests, a fixed seed and no protection of the counter.",
    ],
    review: [
      { id: "bitorder", question: "Which bit is bit 0 of the digest 0x65?", options: ["0, the top bit (0x65 is 01100101)", "1, the bottom bit", "6", "5"], answer: 0, why: "0x65 in binary is 01100101. Reading from the left, bit 0 is 0, bit 1 is 1, and bit 7 is 1." },
      { id: "length", question: "Why must verify check that the signature has one secret per bit?", options: ["Otherwise a list that is empty or short can pass by having nothing wrong in it", "To save time", "Hashes have a fixed length", "To count bits"], answer: 0, why: "A loop over an empty list finds no mismatch and says yes. The exercise mistake did exactly that, and so does any check written as 'all the shown secrets match'." },
      { id: "index", question: "Which index values must a tree verifier refuse for a tree of 4 keys?", options: ["Anything that is not a whole number from 0 to 3, such as -1, 4 or 1.5", "Only 4", "Only negative numbers", "None, the root decides"], answer: 0, why: "-1 and 4 point outside the tree, and the listing refuses both. A negative index passes a check written as 'index >= size' alone." },
      { id: "counter", question: "Why does the signer move its counter before the signature leaves?", options: ["A crash after sending but before saving would reuse the key", "It is faster", "The verifier needs it", "To pick a random leaf"], answer: 0, why: "If the signature is sent first and the machine stops before the counter is saved, the next start uses the same key again. Saving first can waste a key, which is safe." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Know stateful against stateless schemes, the real sizes in FIPS 205, where each is used, and answer interview questions.",
    minutes: 14,
    learned: [
      "LMS and XMSS (RFC 8554, RFC 8391, SP 800-208) are stateful: reusing a one-time key breaks them. NIST requires them in hardware modules that keep their state.",
      "SLH-DSA (FIPS 205) is stateless. A hypertree holds 2^63 to 2^68 keys and a few-time scheme, FORS, signs at the leaves. Each key pair may sign up to 2^64 messages.",
      "SLH-DSA-128s signs in 7,856 bytes with a 32-byte public key. The fast set 128f takes 17,088. Ed25519 is 64 bytes.",
      "NIST IR 8547: RSA, ECDSA and EdDSA signatures are deprecated after 2030 and disallowed after 2035. SLH-DSA, LMS and XMSS are on its list of post-quantum signatures.",
      "Use a maintained library, keep the state of a stateful key where it cannot be rolled back, and never put a stateful key where a backup can restore it.",
    ],
    review: [
      { id: "size", question: "How long is an SLH-DSA-128s signature, and its public key?", options: ["7,856 bytes and 32 bytes", "64 bytes and 32 bytes", "49,856 bytes and 64 bytes", "2,144 bytes and 67 bytes"], answer: 0, why: "FIPS 205 Table 2. 49,856 is SLH-DSA-256f, and 64 and 32 are the Ed25519 signature and public key." },
      { id: "stateful", question: "What is the main danger of a stateful hash-based signature scheme?", options: ["Reusing a one-time key, for example after restoring a backup, breaks the scheme", "The signatures are too short", "It needs quantum computers", "The hash can be reversed"], answer: 0, why: "Each reuse shows more secrets of that key. SP 800-208 requires the state to be kept in hardware modules that cannot be rolled back." },
      { id: "stateless", question: "How does SLH-DSA avoid keeping state?", options: ["It picks the leaf from the message and a random value in a tree of about 2^63 or more keys, and signs there with a few-time scheme", "It uses each key once in order", "It keeps a counter in the public key", "It is not one-time at all"], answer: 0, why: "With so many leaves, two messages almost never meet at the same leaf, and the few-time scheme at the leaf (FORS) keeps a rare repeat from being fatal." },
      { id: "timeline", question: "Under NIST IR 8547 (final, October 2026), when are RSA, ECDSA and EdDSA signatures disallowed in NIST standards?", options: ["After 2035, having been deprecated after 2030", "After 2030", "After 2027", "Never"], answer: 0, why: "Deprecated after 2030 and disallowed after 2035. US federal systems covered by OMB M-26-15 have an earlier phase for signatures, set for 2031." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["lamport", "slhdsa"],
  exercises: ["digest-bits", "reveal", "lamport-verify", "signable", "climb", "wots-digits"],
  levels,
  glossary,
  references,
}
