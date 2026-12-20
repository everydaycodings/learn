import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hybrid: { term: "Hybrid encryption", definition: "Using a slow public-key step once, to agree on a fresh secret key, and a fast symmetric cipher to lock the actual data with it. (A second, unrelated use of the word appears in level 4.)" },
  kem: { term: "KEM (key encapsulation mechanism)", definition: "A pair of operations: encapsulate takes a public key and makes a fresh secret plus a short public capsule, and decapsulate takes the capsule and the private key and gives the same secret back." },
  enc: { term: "enc (the capsule)", definition: "The short public value Alice sends so that Bob can rebuild the secret. With a throwaway key pair it is the throwaway public key: 32 bytes for X25519." },
  kdf: { term: "Key derivation function", definition: "A function that turns a shared secret and some context into a proper key. HKDF is the usual one." },
  aead: { term: "AEAD (authenticated encryption with associated data)", definition: "A cipher that locks data and adds a tag that fails if the data, the nonce or the associated data is changed. AES-GCM and ChaCha20-Poly1305 are AEADs." },
  nonce: { term: "Nonce", definition: "A number used once per key: the extra input that makes two locks under one key different. Repeating one under the same key can leak the data." },
  ad: { term: "Associated data", definition: "Information that an AEAD checks but does not hide, such as a file name. If it differs when opening, the open fails." },
  ephemeral: { term: "Ephemeral (throwaway) key", definition: "A key made for one use and deleted afterwards." },
  oaep: { term: "RSA-OAEP", definition: "The standard way to lock a short message with an RSA public key. It adds random padding, which is why the message must be much shorter than the key." },
  malleable: { term: "Malleability", definition: "A message can be changed in transit and still be accepted. 'Benign' malleability, as RFC 9180 calls it, changes the bytes but not the meaning." },
  hpke: { term: "HPKE (hybrid public key encryption)", definition: "RFC 9180: one standard for hybrid encryption, built from a KEM, a key derivation function and an AEAD." },
  hndl: { term: "Harvest now, decrypt later", definition: "Recording encrypted traffic today in the hope of opening it years later, when a quantum computer exists." },
}

const references: Reference[] = [
  {
    title: "RFC 9180: Hybrid Public Key Encryption",
    href: "https://www.rfc-editor.org/rfc/rfc9180",
    note: "The standard this lesson ends on. Section 4.1 is the Diffie–Hellman KEM, 5.1 the key schedule, 5.2 the nonce, 7.1.4 the all-zero check, and 9.1 and 9.7 what it does not give. Appendix A holds the test vectors the listing reproduces.",
  },
  {
    title: "RFC 8017: PKCS #1 v2.2, RSA Cryptography Specifications",
    href: "https://www.rfc-editor.org/rfc/rfc8017",
    note: "Section 7.1.1: RSA-OAEP takes a message of at most k − 2hLen − 2 bytes, which is 190 for a 2048-bit key with SHA-256.",
  },
  {
    title: "age file encryption format (C2SP)",
    href: "https://github.com/C2SP/C2SP/blob/main/age.md",
    note: "One random file key wrapped separately for each recipient, and the payload in 64 KiB chunks with a counter and a final-chunk flag in the nonce.",
  },
  {
    title: "RFC 9849: TLS Encrypted Client Hello",
    href: "https://www.rfc-editor.org/rfc/rfc9849",
    note: "Uses HPKE to encrypt the inner ClientHello to the server's public key.",
  },
  {
    title: "RFC 10024: Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3",
    href: "https://www.rfc-editor.org/rfc/rfc10024",
    note: "Defines X25519MLKEM768, the other meaning of 'hybrid': two key agreements joined so that both must be broken.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how to lock a big file for someone you have never met, using the slow public-key step only once.",
    minutes: 12,
    learned: [
      "Public-key locking is slow and takes only short messages. RSA-2048 with OAEP and SHA-256 holds at most 190 bytes.",
      "A fast shared-key cipher has the opposite problem: it needs a key both sides already hold.",
      "Hybrid encryption joins them. The public-key step makes a fresh key and a small sealed copy of it, and the fast cipher locks the file.",
      "The package has two parts: a sealed key of fixed size, and a locked file that grows with the file.",
    ],
    review: [
      {
        id: "which-grows",
        question: "A package is made for a 1 KB file and then for a 1 GB file. Which part of the package gets bigger?",
        options: ["The sealed key", "The locked file", "Both, in the same proportion", "Neither: the package has a fixed size"],
        answer: 1,
        why: "The sealed key is one RSA block or one 32-byte public key whatever the file is. The locked file is the file plus a 16-byte tag for each chunk.",
      },
      {
        id: "why-not-rsa",
        question: "Why not lock the whole file with the RSA public key?",
        options: [
          "RSA cannot be used by strangers",
          "RSA-2048 with OAEP and SHA-256 takes at most 190 bytes per block and is thousands of times slower per byte than a symmetric cipher",
          "RSA keys are too short",
          "RSA only works on text",
        ],
        answer: 1,
        why: "A 1 MB file would need 5,264 blocks. One block took about 0.44 ms to open when measured for this lesson, against about 1,150 MB/s for AES-128-GCM.",
      },
      {
        id: "why-not-sym",
        question: "Why not lock the file with a symmetric cipher alone?",
        options: [
          "Symmetric ciphers are weak",
          "Alice and Bob have never met, so they have no shared key to start with",
          "Symmetric ciphers cannot lock files",
          "It would be too fast",
        ],
        answer: 1,
        why: "The cipher is fine. The missing piece is a key that only Alice and Bob hold, and the public-key step supplies it.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow both sides step by step, and say what the key derivation takes as input and why the key must be fresh each time.",
    minutes: 14,
    learned: [
      "There are two ways to get the fresh secret: wrap a random key (RSA-OAEP), or make a throwaway key pair and run Diffie–Hellman with the recipient's public key.",
      "The modern name for the second way is a KEM: encapsulate gives the capsule enc and a shared secret, decapsulate gives the secret back.",
      "The key comes from a key derivation function that is given the label, enc and the recipient's public key as context. The RFC's reason is that this stops a changed spelling of a public value from still opening the file.",
      "A counter nonce is safe only because the key is new for each package. Reuse the throwaway number and two files share a key and nonces.",
      "Associated data, such as a file name, is checked without being hidden.",
    ],
    review: [
      {
        id: "what-is-enc",
        question: "In the throwaway-key-pair way, what is enc?",
        options: ["Alice's private throwaway key", "Her throwaway public key, sent with the file", "The shared secret", "The AES key"],
        answer: 1,
        why: "enc is the public side of the throwaway pair. Bob needs it to run the same Diffie–Hellman step. Alice's private number is thrown away.",
      },
      {
        id: "context-reason",
        question: "RFC 9180 puts the public keys into the key derivation. What does that stop?",
        options: [
          "Bob reading the file",
          "Changing the bytes of enc or of the recipient's key into another spelling of the same value, while the file still opens",
          "Eve learning enc",
          "The file being too large",
        ],
        answer: 1,
        why: "RFC 9180 section 9.1 says it mitigates benign malleability by including all public keys in the context. In the lab, 8 and 31 land on the same dial position, so without enc in the context both opened the package.",
      },
      {
        id: "nonce-safe",
        question: "Why is a plain counter safe as a nonce here?",
        options: [
          "Counters are random enough",
          "The key is new for every package, so no key ever sees a counter value twice",
          "The tag hides the nonce",
          "Nonces do not matter in GCM",
        ],
        answer: 1,
        why: "A nonce must not repeat under one key. Each package has its own key, and inside a package the counter only goes up. Reuse the throwaway number and the key repeats, so the counters collide.",
      },
      {
        id: "ad-meaning",
        question: "A file is sealed with the file name as associated data. What happens if the name is changed in transit?",
        options: ["The file opens but the name is wrong", "The check fails and nothing opens", "The name is encrypted", "Nothing, names are ignored"],
        answer: 1,
        why: "Associated data is not hidden, but it is covered by the tag. Changing it makes every chunk fail its check.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the capsule, the key with context, the counter nonce and the package yourself, on a small clock, with a real HKDF and a real lock in the listing.",
    minutes: 15,
    learned: [
      "You wrote encapsulate and decapsulate on the clock of 23, and refused enc values of 0, 1, 22 and anything off the clock.",
      "You derived a key with the label, enc and Bob's number as context, and built the counter nonce with its last-chunk mark.",
      "You sealed three chunks and opened them all-or-nothing: a changed chunk, a swapped pair or a cut-off end gives no plaintext at all.",
      "The listing runs on real HKDF-SHA-256 and AES-128-GCM in five languages: enc 8, both sides get 2, the key starts a80b0b39.",
    ],
    review: [
      {
        id: "refuse-which",
        question: "On the clock of 23, which enc values must Bob refuse?",
        options: ["Only 0", "0, 1, 22 and anything off the clock", "Every even number", "Nothing: every value works"],
        answer: 1,
        why: "1 to any power is 1, and 22 is minus 1, so 1 or 22 forces the shared number. 0 gives 0. Anything above 22 is not on the clock.",
      },
      {
        id: "last-byte",
        question: "The last chunk is sealed with the last byte of its nonce set to 1. What does that catch?",
        options: [
          "A changed bit in chunk 1",
          "A file whose last chunk has been cut off",
          "A wrong recipient",
          "A repeated nonce",
        ],
        answer: 1,
        why: "Bob treats the final chunk he receives as the last. If the real last chunk was cut off, the new final chunk was sealed with last = 0, so its check fails.",
      },
      {
        id: "release",
        question: "Chunk 2 of 3 fails its check. What should open_file return?",
        options: ["Chunks 1 and 3", "Chunk 1 only", "Nothing", "Chunk 2 with a warning"],
        answer: 2,
        why: "A changed chunk means the file as a whole cannot be trusted, and each chunk has only been shown to belong to it by its own tag. Return nothing.",
      },
      {
        id: "listing-real",
        question: "The listing uses a clock of 23 for the capsule. Why must you not ship it?",
        options: [
          "HKDF is too slow",
          "A clock of 23 can be searched in a few tries, so anyone can find Bob's private number from his public one",
          "AES-GCM is broken",
          "Python cannot do this",
        ],
        answer: 1,
        why: "The key derivation and the lock in the listing are real. The capsule is the toy part: use X25519, as the next level does.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use HPKE for real, know what it gives and what it does not, and answer common interview questions.",
    minutes: 15,
    learned: [
      "HPKE (RFC 9180) is the standard hybrid scheme: a KEM, HKDF and an AEAD. The listing reproduces the RFC's appendix A.1.1 vector and then locks a fresh file.",
      "Large files go in chunks with a counter and a last-chunk mark, and nothing is released before everything is checked.",
      "Base mode does not say who sent the message, does not protect past files if Bob's private key is stolen later, and does not hide the length.",
      "Several recipients share one file key, wrapped once for each. age does this.",
      "'Hybrid' also means two key agreements joined for quantum safety (X25519MLKEM768). That is a different thing from this lesson's meaning.",
    ],
    review: [
      {
        id: "who-sent",
        question: "Mallory has Bob's public key. Can she lock a file for him that he accepts as hers?",
        options: [
          "No, only Alice can lock files for Bob",
          "Yes: base mode proves nothing about the sender, so anyone with Bob's public key can lock a file for him",
          "Only if she steals enc",
          "Only if she knows Bob's private key",
        ],
        answer: 1,
        why: "Anyone can run encapsulate. To know who sent a file, add a signature (the digital signatures lesson).",
      },
      {
        id: "fs",
        question: "Bob's private key is stolen next year. Which recorded base-mode HPKE files can the thief open?",
        options: ["None", "All of them that were locked for that key", "Only the newest", "Only the first chunk of each"],
        answer: 1,
        why: "Each file's secret came from Bob's long-term key, so the thief can redo Bob's side for every recording. RFC 9180 section 9.7.4 says HPKE is not forward secret with respect to recipient compromise.",
      },
      {
        id: "multi",
        question: "How do you lock one file for three recipients?",
        options: [
          "Lock the file three times and send three files",
          "Lock it once under one random file key, and wrap that key once for each recipient",
          "Use one recipient's key for all three",
          "Split the file in three",
        ],
        answer: 1,
        why: "Wrapping a short key three times is cheap. Locking a large file three times is not.",
      },
      {
        id: "two-hybrids",
        question: "What does 'hybrid' mean in X25519MLKEM768?",
        options: [
          "A public-key step plus a symmetric cipher",
          "Two key agreements, X25519 and ML-KEM-768, joined so that an attacker must break both",
          "A file split in chunks",
          "Encryption plus a signature",
        ],
        answer: 1,
        why: "That is the post-quantum use of the word. This lesson's use is public-key plus symmetric.",
      },
      {
        id: "reuse-e",
        question: "Alice reuses her throwaway number for two files. What can a listener do?",
        options: [
          "Nothing, the files are locked",
          "XOR the two locked files and get the XOR of the two plain files, then read one if she knows the other",
          "Learn Bob's private number",
          "Delete a file undetected",
        ],
        answer: 1,
        why: "Same throwaway number, same key, same counter nonces, same keystream. In the lab the first 10 bytes of file 2 came out as text.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["hybrid", "hpke"],
  exercises: ["encapsulate", "decapsulate", "derive-key", "counter-nonce", "seal-package", "open-package"],
  levels,
  glossary,
  references,
}
