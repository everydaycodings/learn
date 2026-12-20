import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, images and keys are all rows of bytes." },
  hex: { term: "Hex", definition: "Hexadecimal: a way to write a byte as exactly two characters, 0 to 9 and a to f. The byte 255 is ff." },
  xor: { term: "XOR", definition: "Exclusive or, written ⊕. Compares two bits and gives 1 only if they differ. Applied to two bytes it works bit by bit, and applying the same byte twice gives the original back." },
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked. Anyone on the way can copy it." },
  cipher: { term: "Cipher", definition: "A public recipe for locking a message with a key and unlocking it again." },
  key: { term: "Key", definition: "The secret that locks and unlocks. In the one-time pad it is a row of bytes as long as the message." },
  pad: { term: "Pad", definition: "The one-time pad itself: the key, a row of random bytes as long as the message, used once. The name comes from paper pads of key pages that were torn off and destroyed after use." },
  uniform: { term: "Uniformly random", definition: "Every possible value is equally likely, and each byte is picked independently of the others. A key can look random and still fail this: bytes that are only lowercase letters are not uniform." },
  perfect: { term: "Perfect secrecy", definition: "Seeing the ciphertext tells an attacker nothing about the message that they did not know before, however much computing power they have. Shannon proved the one-time pad has it." },
  keyspace: { term: "Key space", definition: "The set of all keys that could be used. Perfect secrecy needs at least as many keys as there are messages." },
  crib: { term: "Crib", definition: "A word you guess is somewhere in a message. Cryptanalysts try a crib at every position and see whether the result looks like language." },
  malleable: { term: "Malleable", definition: "A cipher is malleable when someone who cannot read the message can still change it in a controlled way. XOR ciphers are: flip a ciphertext bit and the same message bit flips." },
  keystream: { term: "Keystream", definition: "A long row of bytes made from a short key and a nonce by a stream cipher, and XORed with the message. If it comes from a generator it is not a one-time pad." },
  stream: { term: "Stream cipher", definition: "A cipher that stretches a short key into a long keystream and XORs it into the message. Its security rests on computing effort, not on perfect secrecy." },
  nonce: { term: "Nonce", definition: "A number used once. It is stored with the message in the clear, and the same key must never be used with the same nonce twice." },
  tag: { term: "Authentication tag", definition: "A short value (16 bytes in AES-GCM) computed from the key and the ciphertext. Opening fails unless the tag matches, so any change is caught." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering: it hides the message and checks that nobody changed it." },
}

const references: Reference[] = [
  {
    title: "Claude E. Shannon, Communication Theory of Secrecy Systems (Bell System Technical Journal, 1949)",
    href: "https://www.cs.virginia.edu/~evans/greatworks/shannon1949.pdf",
    note: "Defines perfect secrecy, proves its necessary and sufficient condition (Theorem 6), shows the number of keys must be at least the number of messages, and names the Vernam system as realising it.",
  },
  {
    title: "Crypto Museum: the Washington-Moscow hotline",
    href: "https://www.cryptomuseum.com/crypto/hotline/index.htm",
    note: "The link went live on 13 July 1963 and used one-time tape machines. Each side made its own key tapes and couriers delivered them to the other embassy.",
  },
  {
    title: "Wikipedia: Venona project",
    href: "https://en.wikipedia.org/wiki/Venona_project",
    note: "Soviet messages locked with one-time pads, some pages of which were printed twice in 1942. Roughly 2,200 messages were decrypted and translated. A secondary source: the NSA's own overview was not reachable.",
  },
  {
    title: "OSTI (US Department of Energy): Venona",
    href: "https://www.osti.gov/opennet/manhattan-project-history/Events/1945-present/venona.htm",
    note: "States that the messages used a one-time pad and that a Soviet procedural error let analysts read many of them. The program began in 1943 and was declassified in 1995.",
  },
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "Section 8: every nonce under one key must be unique. The deterministic construction (a fixed field naming the device, then a counter) and the 2^32 limit for random nonces.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a locked message can be impossible to crack, and why that has nothing to do with how hard the attacker tries.",
    minutes: 12,
    learned: [
      "A message locked with a truly random key as long as itself fits every possible message of that length equally well.",
      "So there is nothing to find: trying every key returns every message, and the attacker cannot tell which one is real.",
      "XOR with the key bytes is the lock, and the same XOR is the unlock.",
      "The price: the key must be random, as long as the message, secret, and never used again.",
    ],
    review: [
      {
        id: "every-key",
        question: "An attacker tries every possible key on a one-time pad ciphertext of 6 bytes. What do they get?",
        options: ["Only the real message", "Every possible 6-byte message, exactly once each", "Mostly gibberish, with the real message among a few", "Nothing, the key space is empty"],
        answer: 1,
        why: "For each message there is exactly one key that opens the ciphertext to it. The attacker sees all messages, including every false one, and has no way to say which is real.",
      },
      {
        id: "more-time",
        question: "Why does a faster computer not help against a one-time pad?",
        options: ["The pad is hidden in hardware", "There is nothing to compute: the ciphertext does not favour any message", "The pad is too long to try", "XOR is too slow to reverse"],
        answer: 1,
        why: "Breaking an ordinary cipher means finding the one key that gives sensible text. Here every sensible message of that length comes out of some key, so extra speed has nothing to find.",
      },
      {
        id: "xor-twice",
        question: "You XOR a byte with a key byte, then XOR the result with the same key byte. What do you get?",
        options: ["The key byte", "Zero", "The original byte", "Another scrambled byte"],
        answer: 2,
        why: "XOR with the same value twice cancels out. That is why one pad both locks and unlocks.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the XOR byte by byte, see why the secrecy is perfect, and see exactly what breaks it.",
    minutes: 14,
    learned: [
      "A random key bit makes the locked bit 0 or 1 with equal chance, whatever the message bit was.",
      "Shannon proved the key must have at least as many possibilities as there are messages, so it must be as long as the message.",
      "Length still leaks. And the pad does not stop changes: flip a ciphertext bit and the same message bit flips.",
      "Use the same pad bytes twice and the pad cancels: c1 ⊕ c2 = m1 ⊕ m2, which can be pulled apart by guessing words.",
    ],
    review: [
      {
        id: "coin",
        question: "You see a locked bit of 0. The key bit came from a fair coin. What do you know about the message bit?",
        options: ["It is 0", "It is 1", "Nothing: 0 and 1 are equally likely", "It is the opposite of the key bit"],
        answer: 2,
        why: "A locked 0 comes from message 0 with key 0, or message 1 with key 1. The key bit is a fair coin, so both are equally likely.",
      },
      {
        id: "short-key",
        question: "Why can a key shorter than the message never give perfect secrecy?",
        options: ["It cannot be typed", "There are fewer keys than messages, so some messages have no key that opens the ciphertext to them and can be ruled out", "XOR needs equal lengths", "It would be reused by other users"],
        answer: 1,
        why: "Each key opens the ciphertext to one message. Fewer keys than messages means some messages are impossible, and that is information for the attacker.",
      },
      {
        id: "no-integrity",
        question: "An attacker knows the message is ATTACK and has the ciphertext. Can they turn it into DEFEND without the pad?",
        options: ["No, the pad is perfect", "Yes: XOR the difference ATTACK ⊕ DEFEND into the ciphertext", "Only by guessing the pad", "Only if the pad is reused"],
        answer: 1,
        why: "Perfect secrecy is about reading, not about changing. XOR is malleable, so a known message can be rewritten without the key. A tag is needed to catch it.",
      },
      {
        id: "two-time",
        question: "Two messages are locked with the same pad bytes. What does c1 ⊕ c2 equal?",
        options: ["The pad", "m1 ⊕ m2", "Zero", "A new random value"],
        answer: 1,
        why: "(m1 ⊕ pad) ⊕ (m2 ⊕ pad) = m1 ⊕ m2, because the two pads cancel. Real text has a lot of structure, so guessing a word in one message reveals the same stretch of the other.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the pad, a key that proves any message, a short-key refusal, a pad book that never repeats, and the reuse leak.",
    minutes: 15,
    learned: [
      "You wrote XOR of bytes and of messages, and used XOR to make a key for any message you like.",
      "You refused a key shorter than the message instead of repeating it.",
      "You wrote a pad book that hands out each byte once, and a guess-a-word step that reads one message from another.",
      "Your pad code is for learning. A real pad needs real random bytes and a way to destroy used key.",
    ],
    review: [
      {
        id: "repeat-key",
        question: "Your encrypt repeats a short key to cover a long message. What is wrong?",
        options: ["Nothing, it is faster", "The same key byte locks several letters, so patterns return and the pad is no longer one-time", "It uses too much memory", "The key is no longer secret"],
        answer: 1,
        why: "Repeating the key reuses key bytes inside one message. That is the two-time pad inside a single message, and it can be broken.",
      },
      {
        id: "offset",
        question: "Why does the sender send the offset in the clear with each message?",
        options: ["It is the key", "So the receiver burns the same pad bytes. The offset is not secret", "To save space", "To authenticate the sender"],
        answer: 1,
        why: "Sender and receiver must use the same bytes. The position says where, and it reveals nothing about the bytes themselves.",
      },
      {
        id: "random-source",
        question: "A program fills its pad with Python's random module. Is that a one-time pad?",
        options: ["Yes, it looks random", "No: a pad must come from a physical random source, and this is a program stretching a small starting value", "Yes, if the seed is secret", "Yes, if it is long enough"],
        answer: 1,
        why: "Python's random is predictable, so this is not even safe. A secure generator would be safe in practice, but it also stretches a short secret, which makes it a stream cipher and not a pad.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say why nobody uses a one-time pad, what replaces it, and how to spot a false 'unbreakable' claim.",
    minutes: 14,
    learned: [
      "The pad needs a key as long as all the traffic, delivered safely first, made from real randomness, and never reused. That is why it is rare.",
      "Real systems stretch a short key into a long keystream. Their security depends on computing effort, not on perfect secrecy.",
      "A keystream from a generator is not a one-time pad, and the same never-twice rule becomes the nonce rule.",
      "A claim of an unbreakable one-time pad means: ask where the key comes from, how long it is, and whether it is ever reused.",
    ],
    review: [
      {
        id: "why-not",
        question: "What is the main practical problem with the one-time pad?",
        options: ["XOR is slow", "The key is as long as the message and must reach both people secretly first", "It cannot be implemented in code", "It works only on text"],
        answer: 1,
        why: "If you can move a key that long to someone safely, you could have moved the message that way. And the key must also be stored, made from true randomness, and destroyed.",
      },
      {
        id: "keystream",
        question: "A tool makes a long key from a short password with a generator and calls it a one-time pad. What is it?",
        options: ["A one-time pad", "A stream cipher: the security depends on computing effort, not perfect secrecy", "An unbreakable cipher", "A hash"],
        answer: 1,
        why: "There are far fewer keystreams than messages, so the pad guarantee is gone. It can still be strong, but it is a different thing and it needs a nonce rule.",
      },
      {
        id: "nonce-rule",
        question: "What rule do stream ciphers like ChaCha20 or AES-GCM share with the one-time pad?",
        options: ["Never encrypt short messages", "Never use the same keystream twice: a nonce must not repeat under one key", "Use a key as long as the message", "Never use XOR"],
        answer: 1,
        why: "Two messages on the same keystream give c1 ⊕ c2 = m1 ⊕ m2, exactly like a reused pad. The nonce makes the keystream different for each message.",
      },
      {
        id: "tag",
        question: "What does AES-GCM give you that a one-time pad does not?",
        options: ["Perfect secrecy", "A tag that detects any change, so tampering is rejected", "A shorter message", "No need for a key"],
        answer: 1,
        why: "The tag covers the ciphertext. Opening fails if even a bit changed. The pad has no check, so a changed ciphertext opens to a changed message.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["otp", "stream"],
  exercises: ["xor-byte", "xor-messages", "find-key", "encrypt", "pad-book", "crib-drag"],
  levels,
  glossary,
  references,
}
