import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked. It should look like random bytes, and on its own it says nothing about whether anyone changed it." },
  key: { term: "Key", definition: "The secret number that locks and unlocks, or that makes and checks a seal. Only the people who should be able to do those things hold it." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applied to two bytes it works bit by bit, and applying the same byte twice gives the original back." },
  nonce: { term: "Nonce", definition: "A number used once. Each message under one key needs a different one. It is not secret and it travels with the message." },
  ctr: { term: "Counter mode (CTR)", definition: "A way to use AES on a message of any length. AES encrypts the nonce followed by a counter 1, 2, 3 and so on, and the results form a keystream that is XORed with the message." },
  keystream: { term: "Keystream", definition: "A long row of bytes that looks random, made from a key and a nonce. XORing it into a message locks it, and XORing it again unlocks it." },
  mac: { term: "MAC", definition: "Message authentication code: a short value computed from a message and a secret key. Only holders of the key can make one that fits a given message." },
  tag: { term: "Tag", definition: "The short value a MAC produces. In this lesson it is also called the seal. HMAC-SHA-256 makes a 32-byte tag and AES-GCM a 16-byte tag." },
  hmac: { term: "HMAC", definition: "A MAC built from a hash such as SHA-256 and a key. The previous lesson builds it." },
  aead: { term: "AEAD", definition: "Authenticated encryption with associated data: one operation that hides a message and also makes any change to it, or to the data sealed beside it, detectable. AES-GCM and ChaCha20-Poly1305 are AEADs." },
  aad: { term: "Associated data", definition: "Information that travels in the open but is covered by the tag, such as a row number or a version. It is not hidden, and it cannot be changed without the tag failing." },
  etm: { term: "Encrypt-then-MAC", definition: "Encrypt the message first, then compute the tag over the ciphertext (and the header and nonce). The receiver checks the tag before it decrypts anything." },
  mte: { term: "MAC-then-encrypt", definition: "Compute a tag of the message, add it to the message and encrypt both. The receiver has to decrypt before it can check anything." },
  eam: { term: "Encrypt-and-MAC", definition: "Encrypt the message and, separately, compute a tag of the plaintext. Both are sent. The tag is made from the message itself, so it can reveal things about it." },
  cbc: { term: "CBC", definition: "Cipher block chaining: each 16-byte block of plaintext is XORed with the previous block of ciphertext before it is encrypted. The first block uses a starting value called the IV." },
  padding: { term: "Padding", definition: "Extra bytes added so a message fills whole 16-byte blocks. CBC needs it, counter mode does not." },
  oracle: { term: "Oracle", definition: "Any part of a system that answers questions about secret data, such as a server whose error message differs between bad padding and a bad tag. An attacker asks many times and learns the secret from the answers." },
  gcm: { term: "GCM", definition: "Galois/counter mode: counter mode for secrecy and a polynomial hash, GHASH, for the tag, in one operation. It is the usual AEAD with AES." },
  ghash: { term: "GHASH", definition: "The hash inside GCM. It treats the data as the coefficients of a polynomial and evaluates it at a secret point H, using arithmetic in a field with 2¹²⁸ elements." },
  chacha: { term: "ChaCha20-Poly1305", definition: "An AEAD built from the ChaCha20 stream cipher and the Poly1305 one-time authenticator, defined in RFC 8439. It uses a 12-byte nonce and a 16-byte tag." },
  siv: { term: "AES-GCM-SIV", definition: "An AEAD (RFC 8452) that is misuse resistant: if a nonce is repeated, it leaks only whether two messages were equal, instead of breaking." },
  commitment: { term: "Key commitment", definition: "The property that a ciphertext can be opened by only one key. AES-GCM and ChaCha20-Poly1305 do not have it by themselves: an attacker can build a ciphertext that two keys both accept." },
  replay: { term: "Replay", definition: "Sending a genuine, correctly sealed message again later. The tag is still valid, so other means must stop it, such as a counter or a time inside the sealed data." },
  constanttime: { term: "Constant-time comparison", definition: "A comparison that looks at every byte and takes the same time wherever the two values differ, so timing reveals nothing about how much matched." },
}

const references: Reference[] = [
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "The specification of AES-GCM. Section 8.3 limits random 96-bit nonces to 2^32 messages per key. NIST has announced a revision.",
  },
  {
    title: "RFC 8439: ChaCha20 and Poly1305 for IETF Protocols",
    href: "https://www.rfc-editor.org/rfc/rfc8439",
    note: "Section 2.8 is the AEAD: how the associated data, the ciphertext and both lengths feed the tag, and what a repeated nonce costs.",
  },
  {
    title: "RFC 8452: AES-GCM-SIV: Nonce Misuse-Resistant Authenticated Encryption",
    href: "https://www.rfc-editor.org/rfc/rfc8452",
    note: "The misuse-resistant alternative: a repeated nonce reveals only whether two messages were equal.",
  },
  {
    title: "How to Abuse and Fix Authenticated Encryption Without Key Commitment (Albertini et al., USENIX Security 2022)",
    href: "https://www.usenix.org/conference/usenixsecurity22/presentation/albertini",
    note: "One ciphertext that AES-GCM opens under two keys, real attacks that use it, and fixes.",
  },
  {
    title: "The Cryptographic Doom Principle (Moxie Marlinspike, 2011)",
    href: "https://moxie.org/2011/12/13/the-cryptographic-doom-principle.html",
    note: "Why doing anything with a message before checking its MAC invites attack, with MAC-then-encrypt and padding errors as the examples.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a locked message can still be changed, and what a seal adds.",
    minutes: 12,
    learned: [
      "Encryption hides a message. It does not stop anyone changing it.",
      "In counter mode, XORing a value into a ciphertext byte XORs the same value into the plaintext byte, so an attacker who knows the format can pick the new text.",
      "A tag, made with a secret key, lets the receiver tell that nothing changed. Without the key nobody can make one that fits.",
      "Good practice is one operation that does both jobs: authenticated encryption.",
    ],
    review: [
      {
        id: "flip-effect",
        question: "You flip one bit of a counter-mode ciphertext. What changes after decryption?",
        options: ["The whole message turns to noise", "The same bit of the plaintext, at the same place", "Nothing, because the key is secret", "The key"],
        answer: 1,
        why: "Counter mode XORs a keystream into the message. XOR is bit by bit, so one flipped ciphertext bit flips exactly the plaintext bit in that place.",
      },
      {
        id: "choose-amount",
        question: "An attacker knows byte 4 of the plaintext is the digit 1 and wants it to be 9. What do they XOR into the ciphertext byte?",
        options: ["The key", "1 XOR 9, the old digit with the new one", "9 alone", "The nonce"],
        answer: 1,
        why: "The ciphertext byte is the plaintext byte XOR a keystream byte. XOR in old XOR new and the old digit cancels, leaving the new one, without ever learning the keystream.",
      },
      {
        id: "two-jobs",
        question: "Encryption and a tag do two different jobs. Which is which?",
        options: ["Encryption stops edits, the tag hides the message", "Encryption hides the message, the tag shows whether it was changed", "Both hide the message", "Both stop edits"],
        answer: 1,
        why: "Secrecy and integrity are separate properties. A cipher gives the first, and a MAC gives the second.",
      },
      {
        id: "tag-secret",
        question: "Why can the attacker not simply make a new tag for the edited message?",
        options: ["Tags are too long to compute", "They do not have the secret key the tag is made with", "The tag is encrypted", "The receiver ignores new tags"],
        answer: 1,
        why: "A tag is a function of the message and a secret key. Without the key, any value the attacker invents fails the receiver's check.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Pick the right way to combine a cipher and a MAC, and say what the MAC must cover.",
    minutes: 14,
    learned: [
      "There are three ways to combine them. Encrypt-then-MAC is the one that works without conditions.",
      "Encrypt-and-MAC gives equal tags for equal messages. MAC-then-encrypt makes the receiver decrypt before it can check, which leaks through error messages.",
      "The MAC must cover the header, the nonce, the ciphertext and the lengths, or those can be changed unnoticed.",
      "Associated data is sent in the open and sealed, so a valid record cannot be moved to another place.",
      "AES-GCM and ChaCha20-Poly1305 do all of this in one call. Never use any plaintext before the tag has been checked.",
    ],
    review: [
      {
        id: "safe-order",
        question: "Which order is safe for any cipher and any MAC?",
        options: ["MAC the plaintext, then encrypt both", "Encrypt, then MAC the ciphertext", "Encrypt and MAC the plaintext side by side", "Encrypt twice"],
        answer: 1,
        why: "With encrypt-then-MAC the receiver checks the tag on exactly what arrived, before any decryption, so it never works on attacker-shaped data.",
      },
      {
        id: "eam-leak",
        question: "In encrypt-and-MAC the same message is sent twice with different nonces. What does a listener see?",
        options: ["Different ciphertexts and different tags", "Different ciphertexts and the same tag", "The same ciphertext", "Nothing useful"],
        answer: 1,
        why: "The tag is made from the plaintext and the key only. It does not depend on the nonce, so equal messages give equal tags, and the listener learns they are equal.",
      },
      {
        id: "cover",
        question: "What must the tag cover in encrypt-then-MAC?",
        options: ["The ciphertext only", "The plaintext and the key", "The header, the nonce, the ciphertext and the lengths", "The tag of the previous message"],
        answer: 2,
        why: "Anything the receiver acts on that is not covered can be changed. The lengths pin down where one part ends and the next begins.",
      },
      {
        id: "aad-point",
        question: "A database row is sealed with its row number as associated data. What does that stop?",
        options: ["Reading the row number", "Copying a valid record into another row", "Changing the key", "Reading the record"],
        answer: 1,
        why: "The row number is not hidden. It is part of what the tag covers, so a record only opens in the place it was sealed for.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write encrypt-then-MAC yourself, one tested function at a time, and see the same bytes in five languages.",
    minutes: 15,
    learned: [
      "You wrote the ciphertext edit that changes an amount, the bytes a tag covers, seal and open, and the nonce for a chunk of a stream.",
      "Open checks the tag first, with a comparison that takes the same time wherever the two differ, and only then decrypts.",
      "The encryption key and the MAC key must be separate.",
      "Writing it yourself is for learning. In real code use an AEAD from a library.",
    ],
    review: [
      {
        id: "open-order",
        question: "In your open function, what comes first?",
        options: ["Decrypt, then compare tags", "Rebuild the tag and compare it, then decrypt only if it fits", "Check the length of the plaintext", "Compare the nonce with the last one"],
        answer: 1,
        why: "Decrypting first means working on bytes nobody has verified. The check comes before anything is done with the data.",
      },
      {
        id: "two-keys",
        question: "Why does the example use one key for encryption and a different one for the MAC?",
        options: ["AES needs 16 bytes and HMAC needs more", "So the two jobs cannot interfere, and each can be replaced alone", "It makes the tag shorter", "Nonces need two keys"],
        answer: 1,
        why: "Using one key for two different algorithms is a risk nobody has analysed. Two keys keep the jobs apart. They can come from one master key through a key derivation function.",
      },
      {
        id: "compare",
        question: "Why compare tags in a way that takes the same time wherever they differ?",
        options: ["It is faster", "A comparison that stops at the first difference tells an attacker how many bytes were right", "It checks the length first", "Tags are numbers"],
        answer: 1,
        why: "Timing can reveal how long the matching start was, and an attacker can use that to build a valid tag one byte at a time.",
      },
      {
        id: "ship-own",
        question: "Your encrypt-then-MAC passes every test. Why use a library AEAD in real code?",
        options: ["Your code is wrong somewhere", "A library has been reviewed and tested for years, handles lengths and errors, and is hard to misuse", "AEADs are faster to type", "Standards forbid your own code"],
        answer: 1,
        why: "The risk is in details: what is covered, the comparison, error handling, constant-time code. A reviewed library gets them right once for everyone.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Store data safely with AES-GCM, choose nonces, handle big files, and know what AEAD does not stop.",
    minutes: 14,
    learned: [
      "Store a version byte, a key id, the nonce, the ciphertext and the tag, and seal the header and the context as associated data.",
      "Random 96-bit nonces are fine up to 2^32 messages per key (NIST SP 800-38D). Past that, use counters, a bigger nonce, or a new key.",
      "AES-GCM-SIV survives a repeated nonce, and XChaCha20-Poly1305 makes random nonces safe with 192 bits.",
      "AES-GCM does not commit to its key. Add a key check when an attacker may choose keys.",
      "Seal big files in chunks with the chunk number and a last-chunk flag in the nonce.",
      "AEAD does not stop replay, hide lengths or hide traffic patterns.",
    ],
    review: [
      {
        id: "random-limit",
        question: "How many messages may you seal under one key with random 96-bit nonces in AES-GCM, according to NIST SP 800-38D?",
        options: ["2^8", "2^16", "2^32", "As many as you like"],
        answer: 2,
        why: "Random 96-bit nonces collide by chance at a rate that grows with the square of the number of messages. NIST limits the total to 2^32 messages per key.",
      },
      {
        id: "siv-leak",
        question: "A nonce is repeated with AES-GCM-SIV. What does an observer learn?",
        options: ["The key", "The messages", "Only whether the two messages were equal", "Nothing at all"],
        answer: 2,
        why: "SIV derives its keystream from the message too, so repeating a nonce with different messages gives different keystreams. Equal messages give equal output.",
      },
      {
        id: "commit",
        question: "What does it mean that AES-GCM has no key commitment?",
        options: ["Its key is not secret", "One ciphertext and tag can be built so that two different keys both accept it", "It forgets keys", "It has no tag"],
        answer: 1,
        why: "The tag is a function the attacker can solve for, so with both keys known they can pick a ciphertext that passes both checks. A stored key check closes it.",
      },
      {
        id: "last-flag",
        question: "Why does each chunk's nonce carry a last-chunk flag?",
        options: ["To save a byte", "So that cutting off the end of the stream is detected", "To make chunks bigger", "To reorder chunks"],
        answer: 1,
        why: "Each chunk is genuine on its own. Only the final one was sealed with the flag set, so a stream that ends early fails at its new last chunk.",
      },
      {
        id: "not-stopped",
        question: "Which of these does AES-GCM alone not stop?",
        options: ["Editing a ciphertext byte", "Moving a record to another row sealed with its row number", "Sending an exact copy of a genuine message again", "Changing the header sealed as associated data"],
        answer: 2,
        why: "A copy is a genuine message with a valid tag. Stopping it takes a counter, a time or an id inside the sealed data, and a receiver that remembers.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["etm", "envelope"],
  exercises: ["flip-to", "mac-input", "seal", "open", "chunk-nonce"],
  levels,
  glossary,
  references,
}
