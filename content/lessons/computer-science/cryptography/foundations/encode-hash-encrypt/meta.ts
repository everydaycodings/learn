import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, images and keys are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  encoding: { term: "Encoding", definition: "Rewriting data in another form so that it fits somewhere, such as Base64 or hex. The rules are public and there is no key, so anyone can undo it." },
  base64: { term: "Base64", definition: "An encoding that writes any bytes using 64 safe characters (letters, digits, + and /), three bytes at a time as four characters, with = to pad the end." },
  hash: { term: "Hash", definition: "A fixed-size fingerprint of any input, such as the 32 bytes of SHA-256. The same input always gives the same fingerprint, and nobody can compute the input back from it." },
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked. It should look like random bytes." },
  key: { term: "Key", definition: "The secret that locks and unlocks. Encryption is undone only with the right key." },
  secrecy: { term: "Secrecy", definition: "Only the intended people can read the message. Also called confidentiality. Encryption provides it." },
  integrity: { term: "Integrity", definition: "Any change to the message is noticed. A hash you trust, or a tag from authenticated encryption, can show it." },
  authenticity: { term: "Authenticity", definition: "You know who made the message. It needs a secret only that person has, which a plain hash does not have." },
  nonce: { term: "Nonce", definition: "A number used once. It is mixed into encryption so that locking the same message twice gives different bytes. For AES-GCM it is 12 bytes, public, stored with the ciphertext, and must never repeat under one key." },
  tag: { term: "Tag", definition: "A 16-byte check value that AES-GCM adds to the ciphertext. Decryption fails unless the key, nonce and every byte are exactly right." },
  checksum: { term: "Checksum", definition: "A short number computed from data to catch accidental damage, such as CRC-32. It is not secret and anyone can recompute it, so it does not stop a deliberate change." },
  jwt: { term: "JWT", definition: "JSON Web Token: three Base64-encoded parts separated by dots (header, payload, signature). The payload is readable by anyone who holds the token." },
}

const references: Reference[] = [
  { title: "RFC 4648: The Base16, Base32, and Base64 Data Encodings", href: "https://www.rfc-editor.org/rfc/rfc4648", note: "Section 4 is the alphabet, section 3.5 the rule on leftover bits, section 5 the URL-safe variant, section 10 the test vectors used here." },
  { title: "FIPS 180-4: Secure Hash Standard (SHS)", href: "https://csrc.nist.gov/pubs/fips/180-4/upd1/final", note: "Defines SHA-256. The \"abc\" example in it is the vector this lesson's check uses." },
  { title: "NIST SP 800-38D: Galois/Counter Mode (GCM) and GMAC", href: "https://csrc.nist.gov/pubs/sp/800/38/d/final", note: "The specification of AES-GCM, with the rules on nonces and tags." },
  { title: "RFC 7617: The 'Basic' HTTP Authentication Scheme", href: "https://www.rfc-editor.org/rfc/rfc7617", note: "The credentials are Base64 of user:password. The RFC says they travel as cleartext and Basic needs a secure transport." },
  { title: "RFC 7519: JSON Web Token (JWT)", href: "https://www.rfc-editor.org/rfc/rfc7519", note: "Section 3 shows the three Base64url parts. A signed token is readable by anyone who holds it." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Tell encoding, hashing and encryption apart, and say what each one is for.",
    minutes: 12,
    learned: [
      "Encoding changes the form of data and anyone can undo it. There is no key.",
      "Hashing makes a fingerprint that nobody can turn back into the message. You can only compare.",
      "Encryption can be undone only with the key.",
      "The words plaintext, ciphertext and key, and the three goals: secrecy, integrity and authenticity.",
    ],
    review: [
      {
        id: "which-keeps-secret",
        question: "A string looks like random gibberish. Which treatment is certain to keep the message secret?",
        options: ["Any of the three, if the output looks random", "Encoding it with Base64", "Hashing it", "Encrypting it with a key that only you and your friend know"],
        answer: 3,
        why: "Looking like gibberish proves nothing. Base64 can be undone by anyone, and a hash has no message to give back at all. Only encryption keeps a secret, and only while the key stays secret.",
      },
      {
        id: "undo-encoding",
        question: "What do you need to turn Base64 text back into the original bytes?",
        options: ["The key", "The salt", "Nothing: the rules are public", "The hash"],
        answer: 2,
        why: "Encoding has no secret in it. It exists so data fits somewhere, and the recipe is public.",
      },
      {
        id: "hash-undo",
        question: "You have a hash. How do you check whether a message matches it?",
        options: ["Decode the hash", "Hash the message and compare the two fingerprints", "Decrypt the hash with the key", "You cannot check at all"],
        answer: 1,
        why: "A hash goes one way. You can compute the fingerprint of a candidate and compare, which is all a hash offers.",
      },
      {
        id: "three-goals",
        question: "Which goal means \"I know who made this message\"?",
        options: ["Secrecy", "Integrity", "Authenticity", "Encoding"],
        answer: 2,
        why: "Secrecy is about who can read it, integrity is about whether it changed, authenticity is about who made it.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow text through Base64, see why a hash changes completely, and see what a key and a nonce add.",
    minutes: 14,
    learned: [
      "Base64 cuts every three bytes (24 bits) into four pieces of six bits, and writes each piece as one of 64 characters. = pads the end.",
      "Hex writes two characters per byte and URL encoding writes %XX for unsafe bytes. All encodings are reversible.",
      "A hash always has the same length, and flipping one input bit changes about half of the 256 output bits.",
      "A plain hash proves nothing about who sent it, and guessable inputs can be found by trying them.",
      "Encryption adds a key and a fresh nonce, so equal messages look different, and a tag so that changes are noticed.",
    ],
    review: [
      {
        id: "base64-size",
        question: "How many Base64 characters does 100 bytes of data become?",
        options: ["100", "133", "136", "200"],
        answer: 2,
        why: "Three bytes become four characters. 100 bytes are 33 full groups plus one byte, which needs a last group of four (two characters and two = signs): 34 groups, 136 characters.",
      },
      {
        id: "why-six",
        question: "Why does Base64 cut the bits into pieces of six?",
        options: ["Six bits can hold 64 values, one for each character of the alphabet", "Six is lucky", "Computers store six bits at a time", "The key has six bytes"],
        answer: 0,
        why: "Six bits give 64 patterns, and the alphabet has exactly 64 characters. Three bytes (24 bits) split into four pieces of six with nothing left over.",
      },
      {
        id: "avalanche",
        question: "You flip one bit of the input of SHA-256. About how many of the 256 output bits change?",
        options: ["1", "About 128", "None", "All 256"],
        answer: 1,
        why: "Each output bit behaves like a fair coin that depends on the change, so about half flip. For \"Hi Bob\" the lesson's figure gives between 109 and 147 for every one of the 48 single-bit flips.",
      },
      {
        id: "nonce-why",
        question: "Why does encryption take a fresh nonce for every message?",
        options: ["So the key can be shorter", "So the same message locked twice gives different bytes, and the lock stays safe", "So the hash stays the same", "Because the key changes each time"],
        answer: 1,
        why: "With the same key and the same nonce, equal messages give equal ciphertext, and with AES-GCM a repeated nonce breaks the scheme. A new nonce for each message avoids both.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write Base64 encode and decode yourself, and match the standard's test vectors.",
    minutes: 15,
    learned: [
      "You turned text into bytes, joined three bytes into 24 bits, split them into four six-bit numbers, and looked them up in the alphabet.",
      "You padded the last group with = and wrote a decoder that refuses text no encoder could have written.",
      "You can tell by the shape of a string (length, characters, ending) which tool probably made it.",
    ],
    review: [
      {
        id: "join-shifts",
        question: "To join three bytes a, b, c into one 24-bit number, how far is a shifted left?",
        options: ["6", "8", "16", "24"],
        answer: 2,
        why: "a takes the top eight of the 24 bits, so it moves 16 places. b moves 8 and c does not move.",
      },
      {
        id: "pad-count",
        question: "A group holds 2 bytes. How is it written?",
        options: ["Three characters and one =", "Four characters", "Two characters and two =", "Three characters, no ="],
        answer: 0,
        why: "Two bytes are 16 bits. That fills two six-bit pieces and 4 bits of a third, so three characters carry data, and one = fills the fourth place.",
      },
      {
        id: "refuse",
        question: "Why should a strict decoder refuse \"Zh==\" although it looks like \"Zg==\"?",
        options: ["It is too short", "Both would decode to the same byte, so one byte would have two spellings", "h is not in the alphabet", "It has two = signs"],
        answer: 1,
        why: "The last piece has bits that are thrown away. If they are not zero, a different text gives the same bytes, and any program that compares texts instead of bytes can be fooled.",
      },
      {
        id: "tool-by-shape",
        question: "A value is exactly 64 characters, only 0 to 9 and a to f, and the input could be any length. Which is most likely?",
        options: ["Base64 text", "A SHA-256 hash in hex", "AES ciphertext", "A password"],
        answer: 1,
        why: "32 bytes in hex is 64 characters. Base64 would also use capitals and + or /, and ciphertext grows with its message, so a fixed length for any input points to a hash.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use real libraries for each job, spot the three classic mix-ups, and answer common interview questions.",
    minutes: 14,
    learned: [
      "Use the library for Base64, SHA-256 and AES-GCM, and a fresh random nonce for every message.",
      "Base64 in a Basic authentication header and in a JWT payload hides nothing.",
      "A hash of a value from a small set, such as a 4-digit PIN, is found by trying every value.",
      "Compression and checksums look like scrambling too, and give no secrecy and no protection from a deliberate change.",
    ],
    review: [
      {
        id: "basic-auth",
        question: "A site sends \"Authorization: Basic YWxpY2U6aHVudGVyMg==\". What does an eavesdropper learn?",
        options: ["Nothing, it is encrypted", "The username and password, by decoding Base64", "Only the username", "Only a hash of the password"],
        answer: 1,
        why: "Basic authentication is the Base64 of user:password. It is safe only on top of an encrypted connection.",
      },
      {
        id: "pin-hash",
        question: "Why is a plain SHA-256 hash of a 4-digit PIN no protection against someone who steals it?",
        options: ["SHA-256 can be reversed", "Only 10,000 PINs exist, so they can all be hashed and compared in a moment", "PINs cannot be hashed", "The hash is too long"],
        answer: 1,
        why: "The hash cannot be undone, but the thief does not need to undo it. They try every possible input and compare.",
      },
      {
        id: "jwt-read",
        question: "Who can read the payload of a signed JWT?",
        options: ["Only the server", "Anyone who holds the token", "Only the user", "Nobody without the secret"],
        answer: 1,
        why: "The payload is Base64url text. The signature stops changes, not reading.",
      },
      {
        id: "gcm-nonce-real",
        question: "In real code, where does the AES-GCM nonce come from?",
        options: ["A fixed constant", "The message length", "A secure random generator, fresh for each message", "The key"],
        answer: 2,
        why: "A fixed nonce is used in lessons only to make an output repeatable. Real code draws 12 random bytes for every message.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["base64", "three"],
  exercises: ["to-bytes", "join-bits", "split-bits", "alphabet-lookup", "base64-encode", "base64-decode"],
  levels,
  glossary,
  references,
}
