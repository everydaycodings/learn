import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hash: { term: "Hash", definition: "A function that turns any input into a fixed-size scramble, the same every time for the same input. SHA-256 gives 32 bytes, written as 64 hex characters. You cannot run it backwards." },
  merkle: { term: "Merkle tree", definition: "A tree of hashes: every file is hashed, then the hashes are hashed in pairs, and so on until one hash is left, the root. Named after Ralph Merkle." },
  leaf: { term: "Leaf", definition: "The bottom of the tree: the hash of one file or piece of data." },
  root: { term: "Root", definition: "The single hash at the top of the tree. It depends on every file below it, so it works as a fingerprint of all of them." },
  sibling: { term: "Sibling", definition: "The other hash in a pair. To climb from a hash to its parent you need its sibling, and you need to know whether it sits on the left or the right." },
  proof: { term: "Inclusion proof", definition: "The sibling hashes, with their sides, that let someone who holds one file work out the root. It is also called a Merkle path or audit path." },
  tag: { term: "Tag byte", definition: "One byte put in front of what is hashed: 00 for a file and 01 for a pair of hashes, as in RFC 9162. It keeps a hashed file from ever being mistaken for a hashed pair." },
  consistency: { term: "Consistency proof", definition: "A few hashes that show a log's newer root contains the older log as its first part, with nothing changed or removed." },
  sth: { term: "Signed tree head", definition: "A log's root and its number of entries, signed by the log, so that anyone can hold the log to what it said." },
  dag: { term: "Merkle DAG", definition: "A graph where each object is named by the hash of its contents, including the names of the objects it points to. Git works this way. It is not a binary tree." },
  spv: { term: "Light client", definition: "A wallet that keeps only block headers and checks a payment with a Merkle proof, instead of downloading every transaction. Bitcoin's paper calls it simplified payment verification." },
  ct: { term: "Certificate Transparency", definition: "Public, append-only logs of every certificate that certificate authorities issue, so that a wrongly issued one can be noticed. Each log is a Merkle tree." },
  signature: { term: "Digital signature", definition: "A value made with a private key that anyone with the matching public key can check. It shows who vouched for some data and that the data was not changed." },
  salt: { term: "Salt", definition: "A random value mixed into a hash so that equal inputs give different hashes and a guess can no longer be checked against a table." },
}

const references: Reference[] = [
  { title: "RFC 9162: Certificate Transparency Version 2.0", href: "https://www.rfc-editor.org/rfc/rfc9162", note: "Section 2.1: the tree, inclusion proofs and consistency proofs, with the verification algorithms the lesson implements. Experimental; it obsoletes RFC 6962." },
  { title: "RFC 6962: Certificate Transparency", href: "https://www.rfc-editor.org/rfc/rfc6962", note: "The first definition of the same tree hash (00 and 01 tags, split at a power of two). Logs in use today still speak this API." },
  { title: "Certificate Transparency project test data: merkle_tree_test.cc", href: "https://github.com/google/certificate-transparency/blob/master/cpp/merkletree/merkle_tree_test.cc", note: "The eight inputs, the roots of the first 1 to 8 leaves, and the proof paths the lesson's code is checked against." },
  { title: "Bitcoin Core: src/consensus/merkle.cpp", href: "https://github.com/bitcoin/bitcoin/blob/master/src/consensus/merkle.cpp", note: "The comment at the top explains the duplicate-last-hash flaw (CVE-2012-2459) and how Bitcoin Core defends against it." },
  { title: "Chrome Certificate Transparency log policy", href: "https://github.com/GoogleChrome/CertificateTransparency/blob/main/log_policy.md", note: "Which API logs must speak: static-ct-api v1.1.0, or for logs applying before 1 January 2027, RFC 6962." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a handful of hashes can prove that one piece belongs to a huge file.",
    minutes: 12,
    learned: [
      "Hash the pieces, hash the hashes in pairs, and repeat until one hash, the root, is left.",
      "To check one piece you need that piece, a few sibling hashes and a trusted root. For a million pieces that is 20 hashes.",
      "Change one piece and only the hashes on its path to the root change.",
      "The tree does not make the root trustworthy. The root has to reach you by a route the sender does not control.",
    ],
    review: [
      { id: "why-tree", question: "You hold one trusted fingerprint and download one piece of a huge file from a stranger. Why is a tree better than a hash of the whole file?", options: ["It is harder to forge", "You can check one piece without downloading the rest", "It makes the file smaller", "It hides the file"], answer: 1, why: "A hash of the whole file can only be checked once you have every byte. A tree lets the stranger send a few extra hashes that link your piece to the root." },
      { id: "path-changes", question: "A tree has 8 files and 15 hashes in all. You change one file. How many hashes change?", options: ["1", "4", "8", "15"], answer: 1, why: "The file's own hash and the three hashes above it, up to the root. The other 11 do not depend on that file." },
      { id: "root-source", question: "A stranger sends you a file, a proof and a root. The proof checks out against that root. What does that show?", options: ["The file is genuine", "The file belongs to the tree with that root, and nothing about whether to trust the root", "The stranger is honest", "The root is correct"], answer: 1, why: "Anyone can build a tree around any file and send its root. The proof only links the file to the root, so the root must come from somewhere you trust." },
      { id: "million", question: "How many hashes does a proof need for one piece out of a million?", options: ["About 1,000,000", "About 1,000", "20", "2"], answer: 2, why: "Every step up the tree halves the number of hashes, and a million can be halved 20 times before one is left." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a proof step by step, size it, and see why odd counts and tag bytes matter.",
    minutes: 14,
    learned: [
      "A proof is the sibling hashes from the leaf to the root, each with a side, left or right. Order matters because hash(left, right) differs from hash(right, left).",
      "Each doubling of the number of pieces adds one hash to the proof: 3 for 8, 10 for 1,000, 20 for a million, 30 for a billion.",
      "RFC 9162 splits at the largest power of two below the count. Bitcoin pairs a lone last hash with itself, so two different lists can have the same root.",
      "A 00 tag for files and 01 for pairs keeps a hashed pair from passing as a hashed file.",
    ],
    review: [
      { id: "sides", question: "Why does a proof say whether each sibling is on the left or the right?", options: ["To make it longer", "Because hashing left then right gives a different result from right then left", "So the verifier can skip a step", "It does not need to"], answer: 1, why: "The pair hash is made from the left hash followed by the right hash. Put them the other way round and you get a different hash." },
      { id: "billion", question: "A tree has a billion leaves. The most hashes a proof needs is:", options: ["30", "1,000", "500,000,000", "A billion"], answer: 0, why: "2 multiplied by itself 29 times is 536,870,912, which is less than a billion, and 30 times is 1,073,741,824, which is more. So 30 halvings reach one hash." },
      { id: "bitcoin-dup", question: "Bitcoin pairs a lone last hash with itself. What goes wrong?", options: ["The proof gets longer", "The lists [a, b, c] and [a, b, c, c] have the same root", "The root is shorter", "Nothing, it is just slower"], answer: 1, why: "[a, b, c] pairs c with itself at the bottom, which is exactly what [a, b, c, c] contains. Same root for two lists." },
      { id: "tags-why", question: "Without tag bytes, what can an attacker pass off as a file?", options: ["Nothing", "The 64 bytes of two child hashes, which hash to the inner node above them", "Any text", "A longer proof"], answer: 1, why: "An inner node is the hash of two 32-byte hashes written one after the other. A file with those same 64 bytes has the same hash when files and pairs are hashed alike." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the leaf hash, the pair hash, the root, the proof and the check yourself.",
    minutes: 14,
    learned: [
      "A leaf is SHA-256 of 00 and the file. A pair is SHA-256 of 01, the left hash and the right hash, as bytes.",
      "The root comes from pairing level after level; a lone hash goes up unchanged, which gives the same tree as RFC 9162.",
      "A proof collects the sibling and its side at each level; the check climbs from the file you were given.",
      "The code agrees with the Certificate Transparency project's test roots for 1 to 8 leaves.",
    ],
    review: [
      { id: "bytes-not-text", question: "You hash two child hashes by joining their 64-character hex text. What is wrong?", options: ["Nothing", "You hashed 128 characters of text and not the 64 bytes they stand for", "Hex cannot be hashed", "The tag is missing"], answer: 1, why: "Each hash is 32 bytes. Written in hex it is 64 characters, and hashing those characters gives a different, wrong result." },
      { id: "lone-hash", question: "A level has 5 hashes. What goes up to the next level?", options: ["4 hashes", "3 hashes: two pair hashes and the last hash unchanged", "3 hashes: two pair hashes and the last hash paired with a copy", "5 hashes"], answer: 1, why: "Neighbours pair up, and the fifth has no partner so it goes up alone. That matches RFC 9162. The copy rule is Bitcoin's." },
      { id: "verify-start", question: "Where must a check start from?", options: ["The hash the sender gives", "The hash of the file you were given", "The root", "The first sibling"], answer: 1, why: "If you start from a hash the sender supplies, they can send a hash that climbs to the root without ever sending the file." },
      { id: "root-trusted", question: "Where does the root you compare with come from?", options: ["The same message as the file", "A route you trust and the sender does not control", "The proof's last step", "A guess"], answer: 1, why: "A root sent along with the file and proof can be made to match any file." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Know where Merkle trees run in real systems, what a proof does not give, and which check stops which attack.",
    minutes: 14,
    learned: [
      "Git, Certificate Transparency, Bitcoin light clients, BitTorrent v2 and dm-verity all rest on a root hash.",
      "A consistency proof shows a log only added entries: it rebuilds the old and the new root from the same few hashes.",
      "A proof gives no secrecy, no freshness and no proof of absence.",
      "A verifier must use tag bytes, a proof length fixed by the known tree size, and a root from a trusted place. None is enough alone.",
    ],
    review: [
      { id: "consistency", question: "What does a consistency proof show?", options: ["A file is in the log", "The newer log begins with exactly the older log", "The log is signed", "The log is small"], answer: 1, why: "From a few hashes the verifier rebuilds both the old root and the new one. If both match, no old entry was changed or removed." },
      { id: "no-secrecy", question: "A proof for c.txt includes the leaf hash of d.txt. Why can that leak d.txt?", options: ["It cannot", "Anyone can guess likely contents, hash them and compare", "The hash can be run backwards", "The proof contains d.txt"], answer: 1, why: "If the contents are guessable, hashing the guesses confirms them. A random salt kept with each entry stops that." },
      { id: "absence", question: "Can a standard Merkle tree prove that a file is not in it?", options: ["Yes, with a short proof", "No, you need a sorted or sparse tree for that", "Yes, if the root is signed", "Only for small trees"], answer: 1, why: "A proof shows membership. To show absence the tree must be ordered, so that two neighbouring entries around the gap can be shown." },
      { id: "which-check", question: "A verifier works out left and right from the position and demands the exact proof length for the known tree size. Which attack does that stop that tag bytes alone do not?", options: ["An inner hash passed off as a leaf hash", "A changed file", "A leaked proof", "None"], answer: 0, why: "If the verifier is handed a hash and not a file, there is nothing to put a tag on. Only the exact proof length stops it." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["merkle", "merklelog"],
  exercises: ["leaf-hash", "node-hash", "next-level", "merkle-root", "proof-path", "verify-file"],
  levels,
  glossary,
  references,
}
