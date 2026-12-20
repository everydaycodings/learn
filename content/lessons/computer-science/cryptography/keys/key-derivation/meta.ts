import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Secrets, keys and hashes are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applied to two bytes it works bit by bit, and applying the same byte twice gives the original back." },
  key: { term: "Key", definition: "A secret number that only the people who should be able to do something hold. A cipher, a message authentication code and a signature each need their own." },
  secret: { term: "Shared secret", definition: "A value that two sides both know and nobody else does, for example one they agreed on in public with a key exchange. It is raw material for keys, not yet a key." },
  hash: { term: "Hash function", definition: "A fixed public recipe that turns any input into a short fingerprint. SHA-256 always gives 32 bytes, and changing one bit of the input changes about half of them." },
  hmac: { term: "HMAC", definition: "Hash-based message authentication code: a hash mixed with a secret key, so that only key holders can compute it. HKDF is built from it." },
  kdf: { term: "Key derivation function", definition: "A recipe that turns one secret into one or more keys. The result depends on every bit of the secret, and different labels give unrelated keys." },
  hkdf: { term: "HKDF", definition: "The HMAC-based key derivation function of RFC 5869. It works in two steps, extract and expand, and works with any hash, such as SHA-256." },
  extract: { term: "Extract", definition: "The first step of HKDF: one HMAC with the salt as its key and the secret as its message. It turns a secret that may have structure into 32 bytes that look random." },
  expand: { term: "Expand", definition: "The second step of HKDF: it stretches the extracted value into as many bytes as you ask for, up to 255 blocks of 32 bytes, with a label that says what they are for." },
  prk: { term: "PRK", definition: "Pseudorandom key: the 32 bytes that Extract produces. It is a secret, and Expand uses it as the HMAC key." },
  salt: { term: "Salt", definition: "A value that is mixed in with the secret and does not have to be secret. In HKDF it is the HMAC key of Extract, so a different salt gives a different PRK from the same secret." },
  info: { term: "Info (the label)", definition: "The public text given to Expand that says what the output is for, such as \"client to server key\". Two different labels give unrelated outputs from the same PRK." },
  domain: { term: "Domain separation", definition: "Giving each use of a secret its own label, so that the outputs for two uses can never be the same bytes." },
  nonce: { term: "Nonce", definition: "A number used once with a key. A cipher or authentication mode must never see the same key and nonce for two different messages." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also seals the message, so any change is detected on opening. AES-GCM and ChaCha20-Poly1305 are two." },
  ratchet: { term: "Ratchet", definition: "Replacing a key by a value derived from it, and then deleting the old one, so that a stolen key cannot open earlier messages." },
}

const references: Reference[] = [
  {
    title: "RFC 5869: HMAC-based Extract-and-Expand Key Derivation Function (HKDF)",
    href: "https://www.rfc-editor.org/rfc/rfc5869",
    note: "The definition. Section 2 is Extract and Expand, section 3 explains salt and info, and appendix A has the test vectors this lesson's code is checked against.",
  },
  {
    title: "RFC 9846: The Transport Layer Security (TLS) Protocol Version 1.3 (July 2026)",
    href: "https://www.rfc-editor.org/rfc/rfc9846",
    note: "Section 7.1 is the key schedule drawn in level 4, including HKDF-Expand-Label, which writes the output length and a label into the info.",
  },
  {
    title: "NIST SP 800-108 Rev. 1 (Update 1): Recommendation for Key Derivation Using Pseudorandom Functions",
    href: "https://csrc.nist.gov/pubs/sp/800/108/r1/upd1/final",
    note: "NIST's methods for deriving keys from a key that is already strong, with HMAC, CMAC or KMAC. Final, August 2022, updated 2 February 2024.",
  },
  {
    title: "NIST SP 800-56C Rev. 2: Recommendation for Key-Derivation Methods in Key-Establishment Schemes",
    href: "https://csrc.nist.gov/pubs/sp/800/56/c/r2/final",
    note: "NIST's two-step extract then expand, for turning the result of a key exchange into keys. August 2020; NIST noted on 6 January 2026 that it will revise it.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why one secret should never be used as two keys, and how a label turns it into as many unrelated keys as you need.",
    minutes: 12,
    learned: [
      "One key doing two jobs lets one job's traffic fool the other: a message sealed for sending passes as received, and two directions can reuse a nonce under one key.",
      "A secret two sides agree on is raw material. It may have structure, it is not the right shape, and there is only one of it.",
      "Key derivation does two steps: extract (even out the secret) and expand (make as many keys as you need, each with its own label).",
      "Change a label and only that key changes. Change one bit of the secret or the salt and every key changes.",
    ],
    review: [
      {
        id: "two-jobs",
        question: "A client and server seal their messages with HMAC under one key used in both directions. What can an attacker do with a message the client sent?",
        options: [
          "Read it, because the key is shared",
          "Send it back to the client, which accepts it as if the server had sent it",
          "Nothing, a seal cannot be copied",
          "Work out the key from the seal",
        ],
        answer: 1,
        why: "The seal is valid under the one key, and the client checks incoming messages with that same key, so its own message passes. Separate keys for each direction make the copy fail.",
      },
      {
        id: "raw-secret",
        question: "Why is a secret that two sides agreed on not used directly as an encryption key?",
        options: [
          "It is always too short",
          "It may have structure that is not random, it comes in one piece when you need several keys, and nothing ties it to one job",
          "Encryption cannot use a 32-byte key",
          "It is public",
        ],
        answer: 1,
        why: "The secret is secret, but its bytes are not guaranteed to be evenly random, and one secret has to serve every job. Extract evens it out and expand gives each job its own key.",
      },
      {
        id: "label-change",
        question: "You change the label for the server-to-client key and nothing else. Which keys change?",
        options: ["All of them", "Only the server-to-client key", "None, labels are ignored", "Only the nonce base"],
        answer: 1,
        why: "Extract does not see the label, so the PRK stays the same. Each key is a separate expand with its own label, so only the one whose label changed is different.",
      },
      {
        id: "bit-flip",
        question: "One bit of the shared secret changes. What happens to the derived keys?",
        options: ["One of them changes", "All of them change, each in about half of its bits", "None change", "They change by one bit each"],
        answer: 1,
        why: "The secret goes through HMAC in Extract, so the PRK is completely different, and every key comes from the PRK. In our example 123 of 256 bits changed in the first key.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow extract and expand on real bytes, and learn what salt, label and length each do.",
    minutes: 14,
    learned: [
      "Extract is one HMAC: the salt is its key and the secret is its message. The 32 bytes that come out are the PRK.",
      "Expand makes one block of 32 bytes per HMAC call: HMAC(PRK, previous block + label + counter), with the counter counting from 1.",
      "The salt is public and goes into Extract. The label is public and goes into Expand. Only the secret is secret.",
      "A label and some data must be joined with lengths, or two different pairs can give the same bytes and the same key.",
      "HKDF stops at 255 blocks (8160 bytes), stretching adds no secrecy, and a password is not made strong by HKDF.",
    ],
    review: [
      {
        id: "extract-roles",
        question: "In Extract, which input is the HMAC key and which is the message?",
        options: ["The secret is the key, the salt is the message", "The salt is the key, the secret is the message", "Both are joined and hashed with no key", "The label is the key"],
        answer: 1,
        why: "PRK = HMAC(salt, secret). The salt may be public and even empty (32 zero bytes), so it can serve as the HMAC key, and the secret goes in as the data to be mixed.",
      },
      {
        id: "blocks",
        question: "How many HMAC calls does Expand make for 70 bytes?",
        options: ["1", "2", "3", "70"],
        answer: 2,
        why: "Each call gives 32 bytes. Two calls give 64, so 70 needs a third, and the last block is cut: 3 times 32 is 96, and 26 bytes are thrown away.",
      },
      {
        id: "limit",
        question: "Why can HKDF with SHA-256 give at most 8160 bytes?",
        options: [
          "The secret is only 32 bytes long",
          "The counter in each block is one byte and starts at 1, so there are at most 255 blocks of 32 bytes",
          "SHA-256 cannot hash more than 8160 bytes",
          "It is a choice made for speed",
        ],
        answer: 1,
        why: "Each block ends with its counter as a single byte, so counters 1 to 255 give 255 blocks, and 255 times 32 is 8160.",
      },
      {
        id: "password",
        question: "You derive a key from the password dragon with HKDF alone. What is wrong with that?",
        options: [
          "HKDF cannot take text",
          "An attacker can test a guess with two HMAC calls, which is almost free, so a weak password falls at once",
          "The key will be too short",
          "HKDF output is not random",
        ],
        answer: 1,
        why: "HKDF is fast on purpose. It spreads strong secrets into keys, and it does not make a guessable secret hard to guess. Run a password hash such as Argon2id first, then HKDF.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write Extract and Expand yourself and match the published answers in RFC 5869.",
    minutes: 14,
    learned: [
      "You counted blocks, wrote Extract (one HMAC with the salt as key), wrote Expand (a chain of HMACs with a counter), and joined a label and data with lengths.",
      "Your HKDF matches RFC 5869 cases 1 and 3, including the case with no salt and no label.",
      "Most bugs are in Expand: no counter, a counter that starts at 0, forgetting the previous block, or not cutting the last block.",
      "Your own HKDF is for learning. In real code, call the library.",
    ],
    review: [
      {
        id: "counter",
        question: "Your Expand matches the RFC for outputs of 32 bytes but not for 42. What is the most likely mistake?",
        options: [
          "The first block is wrong",
          "The second block did not include the first block, or its counter is wrong",
          "The salt is wrong",
          "The label is too long",
        ],
        answer: 1,
        why: "For 32 bytes only block 1 is used, and block 1 has no previous block. Block 2 is the first to need the chain and a second counter value.",
      },
      {
        id: "nosalt",
        question: "RFC 5869 case 3 has no salt. What does Extract use as the HMAC key?",
        options: ["Nothing: it skips Extract", "32 zero bytes", "The secret", "The label"],
        answer: 1,
        why: "No salt means a string of 32 zero bytes (the hash length). The secret is still the message.",
      },
      {
        id: "own-hkdf",
        question: "Your HKDF passes every RFC 5869 vector. Why still call the library in real code?",
        options: [
          "The library gives different answers",
          "Test vectors do not cover misuse, memory handling or side channels, and the library has been reviewed for years",
          "Libraries never take a salt",
          "Vectors are not trusted",
        ],
        answer: 1,
        why: "Correct output is the easy part. The library is also tested far beyond a few vectors and handles lengths and errors the same way everywhere.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Derive session keys and per-file keys with a real library, read TLS 1.3's key schedule, and break key derivation six ways.",
    minutes: 14,
    learned: [
      "Session keys: one label for each direction and one for the nonce base, derived on both sides from the same secret, so the keys agree without being sent.",
      "A fresh key for each file comes from the main key, a random salt stored beside the file, and a fixed label.",
      "TLS 1.3 chains HKDF into a tree: each stage adds a secret with Extract and gives several secrets with labelled Expands.",
      "Rotate keys by changing a label or version, and ratchet by deriving the next key from this one and deleting this one.",
      "The mistakes: one label for two keys, overlapping slices, label and data joined without lengths, skipping Extract, salts that differ only by zero bytes, and a secret in the label.",
    ],
    review: [
      {
        id: "file-key",
        question: "Why derive a fresh key for each file from a main key and a random salt?",
        options: [
          "To make the files smaller",
          "So that two files never share a key, and a nonce chosen in one file cannot repeat under the same key in another",
          "So the salt can stay secret",
          "Because HKDF cannot be used twice",
        ],
        answer: 1,
        why: "A repeated key and nonce pair breaks authenticated encryption. With a different key for each file, nonces only have to be unique inside one file.",
      },
      {
        id: "same-info",
        question: "Two keys are derived from one PRK with the same label. What do you get?",
        options: ["Two unrelated keys", "The same key twice", "An error", "Keys that differ in the last byte"],
        answer: 1,
        why: "Expand is a function of the PRK, the label and the length. Same inputs, same output.",
      },
      {
        id: "no-extract",
        question: "A developer skips Extract and passes the shared secret straight to Expand as the PRK. What is lost?",
        options: [
          "Nothing, they are the same",
          "The salt is never used, so two sessions with the same secret and different salts get the same keys, and a secret with structure is not evened out",
          "The label",
          "The length limit",
        ],
        answer: 1,
        why: "The salt only enters in Extract. RFC 5869 allows skipping Extract when the input is already a uniformly random key, and says it should not be skipped for a key exchange result.",
      },
      {
        id: "rotate",
        question: "You change the label from v1 to v2 to rotate keys. If the secret has leaked, are you safe?",
        options: [
          "Yes, the keys are new",
          "No: anyone with the secret and the salt can derive the v2 keys as well, so rotation by label only separates the keys",
          "Yes, because v2 is longer",
          "Only if the salt is secret",
        ],
        answer: 1,
        why: "The label is public. A leaked secret and a public label give the new keys. To recover from a leak you need a new secret.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["hkdf", "sessionkeys"],
  exercises: ["blocks-needed", "extract", "expand", "join-info", "file-key"],
  levels,
  glossary,
  references,
}
