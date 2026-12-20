import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, keys and hashes are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applied to two bytes it works bit by bit, and applying the same byte twice gives the original back." },
  hash: { term: "Hash function", definition: "A fixed public recipe that turns any input into a short fingerprint. SHA-256 always gives 32 bytes. The same input always gives the same fingerprint, and changing one bit changes about half of it. There is no key." },
  key: { term: "Key", definition: "A secret number that only the people who should be able to do something hold. In HMAC the sender and the receiver share one key." },
  mac: { term: "MAC", definition: "Message authentication code: a short value computed from a message and a secret key. Only holders of the key can make a value that fits a given message." },
  tag: { term: "Tag", definition: "The short value a MAC produces for a message. This lesson also calls it the seal. HMAC-SHA-256 makes a 32-byte tag." },
  hmac: { term: "HMAC", definition: "Hash-based message authentication code, defined in RFC 2104. It hashes the message twice, each time mixed with a different version of the key, and it works with any hash such as SHA-256." },
  block: { term: "Block", definition: "The fixed-size piece a hash reads at a time. SHA-256 reads 64 bytes, so HMAC pads its key to 64 bytes." },
  ipad: { term: "ipad and opad", definition: "Two fixed bytes from the HMAC standard: 0x36 (the inner pad) and 0x5c (the outer pad). Each is XORed into every byte of the 64-byte key to make the inner key and the outer key." },
  state: { term: "State", definition: "The running value SHA-256 keeps while it reads a message: eight 32-bit words, 32 bytes in all. When the last block is done, the state is the hash." },
  extension: { term: "Length extension", definition: "An attack on hashes that expose their state, such as SHA-256. Given the hash of a secret followed by a message, an attacker can continue hashing and get the valid hash of a longer message without knowing the secret." },
  constanttime: { term: "Constant-time comparison", definition: "A comparison that looks at every byte and takes the same time wherever the two values differ, so timing reveals nothing about how much matched." },
  replay: { term: "Replay", definition: "Sending a genuine, correctly sealed message again later. The seal is still valid, so it has to be stopped by other means, such as a timestamp." },
  webhook: { term: "Webhook", definition: "A request that one service sends to a web address you provide, when something happens, such as a payment. Because anyone can send a request to that address, you check a seal on it." },
  truncation: { term: "Truncation", definition: "Keeping only the first bytes of a tag to make it shorter. It saves space, and it makes a forger's blind guess more likely to succeed." },
}

const references: Reference[] = [
  {
    title: "RFC 2104: HMAC: Keyed-Hashing for Message Authentication",
    href: "https://www.rfc-editor.org/rfc/rfc2104",
    note: "The definition. Section 2 is the algorithm with ipad and opad, section 3 the key rules, section 5 truncation.",
  },
  {
    title: "RFC 4231: Identifiers and Test Vectors for HMAC-SHA-224, -256, -384, and -512",
    href: "https://www.rfc-editor.org/rfc/rfc4231",
    note: "The published answers this lesson's code is checked against, including the 131-byte key cases.",
  },
  {
    title: "RFC 6151: Updated Security Considerations for the MD5 Message-Digest and the HMAC-MD5 Algorithms",
    href: "https://www.rfc-editor.org/rfc/rfc6151",
    note: "Why MD5 collisions do not break HMAC-MD5, and why new designs should still not use it.",
  },
  {
    title: "RFC 6194: Security Considerations for the SHA-0 and SHA-1 Message-Digest Algorithms",
    href: "https://www.rfc-editor.org/rfc/rfc6194",
    note: "Section 3.3 on HMAC-SHA-1. Written in 2011, so read it as a statement about that date.",
  },
  {
    title: "Stripe documentation: Receive Stripe events in your webhook endpoint",
    href: "https://docs.stripe.com/webhooks#verify-manually",
    note: "A real signed-webhook scheme: the timestamp, the dot, the raw body, HMAC-SHA-256, constant-time comparison and a 5 minute tolerance.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a locked message can still be changed, and how a short seal made with a secret key catches the change.",
    minutes: 12,
    learned: [
      "Encryption hides a message. It does not promise that nobody changed it, and one flipped bit can turn 100 into 900.",
      "A hash is a public fingerprint, so anyone can change a message and compute the new fingerprint. A plain hash proves nothing.",
      "A message authentication code mixes a secret key into the hash, so only key holders can make a seal that fits.",
      "The receiver makes the seal again from what arrived and compares. A different message or a different key gives a different seal.",
    ],
    review: [
      {
        id: "encrypt-not-enough",
        question: "An attacker cannot read your encrypted message. Why might you still need a seal on it?",
        options: [
          "Encrypted messages are always too long",
          "They may be able to change it without reading it, and the receiver would not notice",
          "The key is sent along with the message",
          "Encryption makes messages slower",
        ],
        answer: 1,
        why: "Hiding and protecting are different jobs. In some modes flipping a bit of the locked message flips the same bit of the unlocked one. A seal lets the receiver detect any change.",
      },
      {
        id: "plain-hash",
        question: "A message is sent with its SHA-256 hash. Why does that not prove nobody changed it?",
        options: [
          "SHA-256 is too slow",
          "The hash is too short to compare",
          "Whoever changes the message can compute the new hash, because there is no key",
          "Hashes cannot be recomputed",
        ],
        answer: 2,
        why: "The recipe is public and needs no secret. An attacker changes the message, hashes it, and replaces the old hash with the new one.",
      },
      {
        id: "who-can-seal",
        question: "In an HMAC, who can make a seal that fits a given message?",
        options: ["Anyone who sees the message", "Anyone who knows the hash function", "Only someone who holds the key", "Only the receiver"],
        answer: 2,
        why: "The hash function is public and so is the message. The key is the only thing an outsider lacks. Note that the receiver holds the key as well, so the receiver can also make seals.",
      },
      {
        id: "receiver-job",
        question: "What does the receiver do to check a seal?",
        options: [
          "Decrypt the seal with the key",
          "Make the seal again from the message that arrived and compare it with the one that came with it",
          "Ask the sender to send the message again",
          "Hash the seal",
        ],
        answer: 1,
        why: "There is nothing to decrypt. The check is to recompute and compare. If the message or the key differs, the two seals differ.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow HMAC through its two passes with real bytes, and see a real forgery break the obvious design.",
    minutes: 14,
    learned: [
      "Hashing the key followed by the message fails: SHA-256's output is its running state, so anyone can carry on from it and seal a longer message.",
      "HMAC pads the key to 64 bytes, XORs it with 0x36 for an inner pass and with 0x5c for an outer pass, and hashes twice.",
      "The outer hash covers a fixed-size inner hash, so a forged message cannot be carried on from a tag.",
      "Tags may be truncated, but not below half the hash length or 80 bits, and tags must be compared in constant time.",
    ],
    review: [
      {
        id: "why-extension",
        question: "Why can an attacker forge a seal made as SHA-256(key + message), without the key?",
        options: [
          "SHA-256 can be run backwards",
          "The seal is SHA-256's internal state, so they can load it and keep hashing more text",
          "They can guess the key quickly",
          "The key is stored inside the seal",
        ],
        answer: 1,
        why: "The 32 bytes of output are exactly the running value after the last block. Loading it and hashing more continues the same computation, and the key is already inside it.",
      },
      {
        id: "two-passes",
        question: "How does HMAC avoid that attack?",
        options: [
          "It uses a longer key",
          "It hashes the result a second time with the key mixed in again, so the output is not a state anyone can continue from the message",
          "It encrypts the message first",
          "It removes the padding",
        ],
        answer: 1,
        why: "The outer hash covers the key and the 32-byte inner hash. To seal a longer message the attacker would need a new inner hash, which needs the inner key.",
      },
      {
        id: "long-key",
        question: "HMAC-SHA-256 gets a 100-byte key. What happens to it?",
        options: [
          "It is cut to its first 64 bytes",
          "It is hashed with SHA-256 first, then padded with zeros to 64 bytes",
          "HMAC refuses it",
          "It is used as it is",
        ],
        answer: 1,
        why: "The block is 64 bytes. A longer key is hashed down to 32 bytes first, and a shorter one is padded with zeros.",
      },
      {
        id: "truncate",
        question: "You keep only the first 4 bytes of an HMAC-SHA-256 tag to save space. What is the risk?",
        options: [
          "None, the rest of the tag was wasted",
          "The key is revealed",
          "A forger who just guesses has a 1 in about four billion chance each time, which is far too high",
          "The tag cannot be compared",
        ],
        answer: 2,
        why: "A 4-byte tag can take about 4.3 billion values. RFC 2104 says to keep at least half the hash length and at least 80 bits.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write HMAC-SHA-256 and a safe tag comparison yourself, and match the standard's published answers.",
    minutes: 14,
    learned: [
      "You wrote the XOR with a pad byte, the 64-byte key block, HMAC itself and a comparison that never stops early.",
      "Your HMAC matches the answers in RFC 4231, including the case with a key longer than 64 bytes.",
      "Most bugs come from the key: not padding it, not hashing a long key, or mixing up text and bytes.",
      "Your own HMAC is for learning. In real code, call the library.",
    ],
    review: [
      {
        id: "wrong-output",
        question: "Your HMAC is right for short keys but wrong for the RFC's 131-byte key. What is the most likely cause?",
        options: [
          "The ipad value is wrong",
          "A key longer than 64 bytes was not hashed first",
          "The message is too long",
          "SHA-256 is broken",
        ],
        answer: 1,
        why: "A wrong pad value would break every key. Only keys longer than the block take the hashing branch.",
      },
      {
        id: "same-pad",
        question: "Your HMAC returns a value, but it differs from every published answer, even for tiny keys. You used 0x36 for both passes. What changes?",
        options: [
          "Nothing, the pads are interchangeable",
          "The outer pass must use 0x5c, so the outer key differs from the inner key",
          "Both passes must use 0x5c",
          "The outer pass should not use a pad",
        ],
        answer: 1,
        why: "The standard fixes 0x36 for the inner pass and 0x5c for the outer. With the same pad twice you get a different function that is not HMAC.",
      },
      {
        id: "early-return",
        question: "Why does a safe tag comparison not return at the first byte that differs?",
        options: [
          "It would be slower",
          "How long it takes would tell an attacker how many leading bytes were right",
          "Tags always differ in the last byte",
          "Languages do not allow early returns",
        ],
        answer: 1,
        why: "An attacker who can time replies can then find the tag one byte at a time. Collect all differences and decide at the end.",
      },
      {
        id: "ship-own",
        question: "Your HMAC passes every RFC 4231 vector. Why still use the library in real code?",
        options: [
          "The library gives different answers",
          "Test vectors do not cover timing behaviour, memory handling and misuse, and the library has been reviewed for years",
          "Libraries never need a key",
          "Test vectors are not trusted",
        ],
        answer: 1,
        why: "Correct output is the easy part. A library also compares in constant time, handles long inputs by streaming, and has been tested far beyond a few vectors.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Sign and verify real requests with a library, know what a MAC does not give, and forge against the weak design yourself.",
    minutes: 14,
    learned: [
      "A webhook signature covers the timestamp and the raw body, is compared in constant time, and is followed by an age check.",
      "A valid seal on an old message is a replay. A timestamp and a tolerance, or a stored message ID, stop it.",
      "A MAC gives no secrecy and no proof to a third party, because both sides hold the key. Signatures cover that.",
      "Encrypt, then MAC the ciphertext, or use an authenticated mode. Use a separate key for each job.",
      "You forged a message against SHA-256(key + message) and watched the same trick fail against HMAC.",
    ],
    review: [
      {
        id: "replay",
        question: "An attacker records a genuine, correctly signed webhook and sends it again an hour later. The signature checks out. What stops this?",
        options: [
          "A longer key",
          "The timestamp is part of what is signed, and the receiver rejects requests older than a few minutes",
          "Encrypting the body",
          "Nothing can stop it",
        ],
        answer: 1,
        why: "The signature proves who made the message, not when it is being sent. Signing the timestamp and checking its age closes the gap.",
      },
      {
        id: "third-party",
        question: "A shop receives an HMAC-sealed order from a customer and later the customer denies sending it. Why can the shop not prove it to a judge?",
        options: [
          "HMAC is too weak",
          "The shop holds the same key, so it could have made the seal itself",
          "The judge cannot read hex",
          "The tag is too short",
        ],
        answer: 1,
        why: "A MAC is symmetric. A seal convinces the key holders that the other one made it, and nobody else. A digital signature uses a key pair so that only one side can sign.",
      },
      {
        id: "order",
        question: "You encrypt with AES-CBC and add an HMAC. In which order is it safer?",
        options: [
          "MAC the plaintext, then encrypt the plaintext",
          "Encrypt, then MAC the ciphertext, and check the MAC before decrypting",
          "Decrypt first, then check the MAC",
          "The order does not matter",
        ],
        answer: 1,
        why: "Checking the MAC first means forged ciphertext is thrown away before any decryption runs, which closes attacks such as the padding oracle.",
      },
      {
        id: "old-hashes",
        question: "Collisions have been found for MD5 and SHA-1. Is HMAC-SHA-1 broken for that reason?",
        options: [
          "Yes, completely",
          "No: RFC 6194 (2011) says there was no indication the collision attacks reach HMAC-SHA-1, though new designs should still choose SHA-256",
          "Only for keys shorter than 64 bytes",
          "It was never secure",
        ],
        answer: 1,
        why: "RFC 6194 says there is no indication that the SHA-1 attacks extend to HMAC-SHA-1, and RFC 6151 says the same of HMAC-MD5. A new design should still avoid both.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["hmac", "webhook"],
  exercises: ["xor-pad", "key-block", "hmac", "same-tag", "check-request", "glue-pad"],
  levels,
  glossary,
  references,
}
