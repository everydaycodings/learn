import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  padding: { term: "Padding", definition: "Extra bytes added to the end of a message so that its length is a whole number of 16-byte blocks. PKCS#7 adds N bytes that each have the value N, where N is 1 to 16. A full block of 16 bytes gets a whole extra block of padding." },
  xor: { term: "XOR", definition: "Exclusive or: compare two numbers bit by bit, giving 1 where the bits differ and 0 where they match. XOR with the same value twice gives back the original." },
  cbc: { term: "CBC", definition: "Cipher block chaining: each plaintext block is mixed (XORed) with the previous ciphertext block before it is encrypted. The first block uses a starting value, the IV. To decrypt, undo the encryption of a block, then XOR it with the block before it." },
  iv: { term: "IV", definition: "Initialisation vector: the 16 starting bytes that CBC mixes into the first block. It travels in the open next to the ciphertext, and it must be unpredictable." },
  oracle: { term: "Oracle", definition: "Anything that answers questions about a secret when asked. A server that says \"bad padding\" is an oracle for one yes/no question about the plaintext it just decrypted." },
  mac: { term: "MAC", definition: "Message authentication code: a short value made from a message and a secret key, so that the receiver can tell the message was not changed. HMAC-SHA-256 gives 32 bytes. The value is also called the tag." },
  mte: { term: "MAC-then-encrypt", definition: "Make the tag from the message, put the tag inside the message, then encrypt it all. The receiver has to decrypt before it can check anything." },
  etm: { term: "Encrypt-then-MAC", definition: "Encrypt the message, then make the tag from the IV and the ciphertext and send it alongside. The receiver checks the tag first and decrypts only if it passes." },
  aead: { term: "AEAD", definition: "Authenticated encryption with associated data: one operation that encrypts and tags together and refuses a damaged message before releasing any plaintext. AES-GCM and ChaCha20-Poly1305 are AEAD ciphers. They have no padding step." },
  constant: { term: "Constant-time comparison", definition: "A comparison that looks at every byte and takes the same time wherever two values differ, so the time does not tell the sender how many leading bytes were right." },
  uniform: { term: "Uniform error", definition: "One fixed reply for every kind of failure, so the sender cannot tell which check failed. The server may log the real reason privately." },
}

const references: Reference[] = [
  { title: "Vaudenay, Security Flaws Induced by CBC Padding (EUROCRYPT 2002, LNCS 2332, pages 534 to 546)", href: "https://iacr.org/archive/eurocrypt2002/23320530/cbc02_e02d.pdf", note: "The paper that named the problem: a receiver that reacts differently to bad padding is a side channel. Its abstract also shows that some natural fixes fail." },
  { title: "Möller, Duong and Kotowicz, This POODLE Bites: Exploiting the SSL 3.0 Fallback (September 2014)", href: "https://openssl-library.org/files/ssl-poodle.pdf", note: "The advisory for CVE-2014-3566: a padding oracle on SSL 3.0, reachable by forcing a protocol downgrade." },
  { title: "AlFardan and Paterson, Lucky Thirteen (2013)", href: "https://www.isg.rhul.ac.uk/tls/Lucky13.html", note: "Timing differences in TLS and DTLS CBC decryption act as a padding oracle even when the error messages are the same. Random delays do not work as a fix." },
  { title: "RFC 7366: Encrypt-then-MAC for TLS and DTLS (2014)", href: "https://www.rfc-editor.org/rfc/rfc7366", note: "Lets a client and server agree to tag the ciphertext instead of the plaintext. The abstract says MAC-then-encrypt has been the subject of many vulnerabilities." },
  { title: "RFC 5652, section 6.3: the padding rule", href: "https://www.rfc-editor.org/rfc/rfc5652#section-6.3", note: "Pad with k - (length mod k) bytes that all have that value, even when the input is already a whole number of blocks." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what padding is, and why a server that tells you which check failed gives away a secret.",
    minutes: 11,
    learned: [
      "Padding fills the last block, and its last byte says how many padding bytes there are.",
      "A server that decrypts and then says \"bad padding\" answers a yes/no question about secret plaintext.",
      "One answer is a tiny leak. Vaudenay showed in 2002 that a stream of them is enough to read a message.",
      "The fix is to make every failure look the same, and to check a tag before anything else.",
    ],
    review: [
      { id: "pad16", question: "A message is exactly 16 bytes long. How many bytes of padding does PKCS#7 add?", options: ["0", "1", "16"], answer: 2, why: "Padding is always added. Without it the receiver could not tell a message ending in a 1 from a padding byte. A whole extra block of sixteen 16s goes on." },
      { id: "oracle-what", question: "What makes a server an oracle here?", options: ["It runs slowly", "Its reply depends on a secret, and anyone can ask", "It uses AES", "It stores the key"], answer: 1, why: "The reply \"bad padding\" is true or false depending on the plaintext the server just decrypted. The sender sees that reply, so the sender is asking a yes/no question about secret data." },
      { id: "bad-padding-leak", question: "Why is \"bad padding\" a worse reply than \"invalid message\"?", options: ["It is longer", "It names the check that failed, which says something about the plaintext", "It is rude", "It uses more bandwidth"], answer: 1, why: "\"Invalid message\" says only that something was wrong. \"Bad padding\" says the message got as far as padding and the padding was wrong, which is a fact about the decrypted bytes." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one CBC decryption, see where the padding check sits, and say in words how much a reply leaks.",
    minutes: 12,
    learned: [
      "CBC decryption: undo the block cipher, then XOR with the block just before it, which travels in the open.",
      "The padding check looks at the plaintext, so its result is a statement about secret bytes.",
      "A sender who can change the block before can change what the receiver sees, so the reply works as a question the sender chooses.",
      "Cost: roughly up to 256 guesses for each byte, so up to 4,096 for a 16-byte block.",
      "POODLE (2014) and Lucky Thirteen (2013) are the same flaw in real TLS.",
    ],
    review: [
      { id: "where-check", question: "Where in CBC decryption does the padding check run?", options: ["Before the cipher, on the ciphertext", "After the XOR, on the plaintext", "On the key", "On the IV only"], answer: 1, why: "The receiver can only see padding once the block is decrypted and XORed with the block before it. That is why the check's result says something about secret bytes." },
      { id: "block-before", question: "Why can a sender change what the receiver sees in the last block?", options: ["It knows the key", "The block before it is sent in the open and goes into the XOR", "AES is weak", "The IV is secret"], answer: 1, why: "Plaintext block = decrypt(block) XOR the block before it. The block before is part of the message the sender made, so the sender can change it, and with it the plaintext the receiver checks." },
      { id: "cost", question: "The known worst-case cost of reading one byte this way is about how many guesses?", options: ["2", "16", "256", "65,536"], answer: 2, why: "A byte has 256 possible values, and each guess is answered yes or no, so at most 256 guesses settle one byte. A 16-byte block is then at most 16 times that, 4,096." },
      { id: "lucky13", question: "Lucky Thirteen worked although the server said the same thing for every failure. What did it use?", options: ["The error text", "How long the reply took", "The key length", "The IV"], answer: 1, why: "The work done before the reply differed slightly, so the time differed slightly. A uniform message is not enough: the work must not depend on secret bytes either." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the padding rule, the check, the one-reply rule and the safe order of opening, then run a repaired receiver.",
    minutes: 14,
    learned: [
      "Padding length is 16 minus the length mod 16: always 1 to 16.",
      "A valid last block ends in N bytes that all equal N, with N from 1 to 16.",
      "Map every failure to one reply. Check the tag first and stop. Compare tags without an early exit.",
      "The repaired receiver gives the same single error for a flipped bit, a short tag, empty input, a ragged length and a sender's broken padding.",
    ],
    review: [
      { id: "tag-first", question: "In the repaired receiver, which comes first?", options: ["Decrypt", "Check the padding", "Check the tag", "Read the IV"], answer: 2, why: "The tag covers the IV and ciphertext, so it can be checked without decrypting. A message that fails never reaches the cipher or the padding check, so nothing about secret bytes shows." },
      { id: "iv-in-tag", question: "Why is the IV inside the tag's input?", options: ["To make the tag longer", "Changing the IV changes the first plaintext block, so it must be protected too", "HMAC needs two inputs", "No reason"], answer: 1, why: "The IV is XORed into the first block like any earlier block. If the tag left it out, a damaged IV would pass the tag and change the plaintext." },
      { id: "log-reason", question: "May the server write \"bad padding\" in its own private log?", options: ["Never", "Yes: the sender never sees the log", "Only on Tuesdays", "Only if encrypted"], answer: 1, why: "The rule is about what the sender can see. A private log helps debugging. After the tag check, bad padding means the sender had the key, so it is a bug on that side." },
      { id: "early-exit", question: "Why must the tag comparison not stop at the first different byte?", options: ["It would be slower", "Where it stops can be timed, and says how many leading bytes were right", "Python forbids it", "Tags have no order"], answer: 1, why: "A comparison that returns at the first mismatch takes longer when more leading bytes match. A sender who can time it learns the tag a byte at a time. The next lesson is about this." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Pick authenticated encryption in real code, spot the leak in a handler, and explain it in an interview.",
    minutes: 13,
    learned: [
      "Prefer an AEAD cipher (AES-GCM, ChaCha20-Poly1305): no padding step, and a damaged message is refused before any plaintext exists.",
      "If CBC is forced on you, use encrypt-then-MAC, a constant-time tag check first, and one error.",
      "One message is not enough: the work done before the reply must not depend on secret bytes.",
      "TLS 1.3 allows only AEAD ciphers, so it has no padding oracle of this kind.",
    ],
    review: [
      { id: "same-message", question: "A server decrypts first but says \"invalid message\" for every failure. Is it safe?", options: ["Yes", "Not yet: a padding failure stops earlier than a MAC failure, and that difference can be timed", "No, because the message is too long", "Yes, if it uses TLS"], answer: 1, why: "In the lab the padding failure stops after the padding check and the MAC failure goes one step further. That is a small time difference, and Lucky Thirteen turned such differences into an attack." },
      { id: "gcm", question: "Why does AES-GCM have no padding oracle of this kind?", options: ["Its blocks are bigger", "It needs no padding and checks its tag before returning any plaintext", "It uses a bigger key", "It is newer"], answer: 1, why: "GCM turns the block cipher into a stream cipher (counter mode), so there is nothing to pad. The tag is checked first, and a message that fails gives no plaintext at all." },
      { id: "random-delay", question: "Someone adds a random wait before each error reply. Does that fix the timing leak?", options: ["Yes", "No: an attacker averages many replies and the noise cancels", "Only for short messages", "Yes, if the wait is long"], answer: 1, why: "The Lucky Thirteen page says random delays do not work, because they can be averaged out. The fix is to make the work the same, or to check the tag first so there is no secret-dependent work." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["oracle-fix"],
  exercises: ["pad-length", "valid-padding", "public-reply", "open-order", "same-tag"],
  levels,
  glossary,
  references,
}
