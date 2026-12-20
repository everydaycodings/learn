import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  stego: { term: "Steganography", definition: "Hiding that a message exists at all, by tucking it inside something ordinary such as a picture. From Greek steganos, covered, and graphein, to write." },
  cover: { term: "Cover", definition: "The ordinary-looking thing a message is hidden in, here a picture. Before hiding it is the cover; after hiding it is the stego object." },
  payload: { term: "Payload", definition: "The secret that is hidden: here the message, with its length in front." },
  stegoobject: { term: "Stego object", definition: "The cover after the payload is inside it. It should look and behave like the cover." },
  pixel: { term: "Pixel", definition: "One dot of a picture. It is stored as three numbers from 0 to 255: how much red, green and blue light." },
  lsb: { term: "LSB (least significant bit)", definition: "The last bit of a number, the one worth 1. Changing it moves the number by 1 at most, which is why it can carry a hidden bit." },
  bit: { term: "Bit", definition: "One on/off switch, written 0 or 1. Eight bits make a byte." },
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255." },
  lengthfield: { term: "Length field", definition: "The 16 bits at the start of the hidden data that say how many bytes follow, so the reader knows where to stop." },
  capacity: { term: "Capacity", definition: "How much a cover can hold. Hiding one bit per colour value, a picture holds its number of values divided by 8, minus the two length bytes." },
  lossy: { term: "Lossy compression", definition: "A way to make a file smaller by throwing away detail nobody is expected to see. JPEG is lossy. The thrown-away detail includes the last bits." },
  jpeg: { term: "JPEG", definition: "A picture format that cuts the picture into 8 by 8 blocks and keeps them only roughly. It is lossy, so a stego picture saved as JPEG loses its last bits." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects changes. AES-GCM gives back the message only if the ciphertext and any extra data it covers are exactly as sealed." },
  nonce: { term: "Nonce", definition: "A number used once. AES-GCM takes a 12-byte one that is stored next to the ciphertext and must never repeat under the same key." },
  aad: { term: "Associated data", definition: "Extra data that AES-GCM does not encrypt but does cover with its tag. Change it, and opening fails." },
  steganalysis: { term: "Steganalysis", definition: "The opposite craft: looking at a picture to decide whether something is hidden in it. The next lesson covers it." },
  watermark: { term: "Watermark", definition: "A mark hidden in a picture that is meant to survive edits, unlike the fragile last-bit message here." },
}

const references: Reference[] = [
  {
    title: "Herodotus, The Histories, book 5 chapter 35 and book 7 chapter 239 (translation by A. D. Godley, 1920), Perseus Digital Library",
    href: "https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0126:book=5:chapter=35",
    note: "The two oldest hiding stories in this lesson: a message on a shaved head, and one under the wax of a writing tablet (7.239).",
  },
  {
    title: "Steganography, Wikipedia",
    href: "https://en.wikipedia.org/wiki/Steganography",
    note: "Where the word comes from: Greek steganos and graphia, and its first recorded use as a book title by Johannes Trithemius in 1499.",
  },
  {
    title: "ITU-T T.81 (JPEG), Annex K",
    href: "https://www.w3.org/Graphics/JPEG/itu-t81.pdf",
    note: "The JPEG standard. Annex K gives the example quantization tables used in the measurement, and the EOI marker FFD9 that ends a file.",
  },
  {
    title: "MITRE ATT&CK T1027.003: Obfuscated Files or Information, Steganography",
    href: "https://attack.mitre.org/techniques/T1027/003/",
    note: "How attackers hide data in images and what defenders can look for.",
  },
  {
    title: "ESET: Stegano exploit kit hides in pixels of malicious banner ads (6 December 2016)",
    href: "https://www.eset.com/blog/en/research/stegano-exploit-kit",
    note: "A documented case of malicious code hidden in the transparency values of advertising banners.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a message hides inside a picture, why nobody sees it, and how it differs from encryption.",
    minutes: 12,
    learned: [
      "Encryption hides what a message says. Steganography hides that there is a message.",
      "The three names: cover (the ordinary thing), payload (the secret), stego object (the cover with the payload inside).",
      "A picture is rows of numbers, three per pixel, each 0 to 255. Changing the last bit of one moves it by 1 at most.",
      "Put one message bit in the last bit of each value, and the picture looks the same.",
    ],
    review: [
      {
        id: "goal",
        question: "What does steganography hide that encryption does not?",
        options: ["The key", "The fact that a message exists", "The length of the message", "The algorithm"],
        answer: 1,
        why: "An encrypted message is plainly a locked box. A steganographic one looks like an ordinary picture, so nobody thinks to look for a message.",
      },
      {
        id: "names",
        question: "You hide a note in a photo. Which one is the stego object?",
        options: ["The note", "The photo before", "The photo with the note inside", "The key"],
        answer: 2,
        why: "The photo before is the cover and the note is the payload. The stego object is the cover with the payload in it.",
      },
      {
        id: "last-bit",
        question: "Why is the last bit of a colour value a good place to hide data?",
        options: [
          "It is the only bit that can be changed",
          "Changing it moves the value by 1 out of 255, which nobody can see",
          "It is encrypted already",
          "It is stored apart from the picture",
        ],
        answer: 1,
        why: "The last bit is worth 1. Flipping it changes a colour by one step in 255. The top bit is worth 128, and flipping it would change the colour a lot.",
      },
      {
        id: "length",
        question: "Why does the hidden data start with its length?",
        options: [
          "So the reader knows where the message stops",
          "So the picture looks bigger",
          "To encrypt the message",
          "To check the picture is not a JPEG",
        ],
        answer: 0,
        why: "Every last bit holds something, hidden or not, so the reader cannot tell where the message ends. The length tells them how many bits to take.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a message bit by bit into the last bits of a picture and back out, and see why a key helps.",
    minutes: 13,
    learned: [
      "Each letter becomes a byte, each byte eight bits, top bit first, after a 16-bit length.",
      "Hiding clears a value's last bit and puts a message bit there. Reading takes the last bit of each value back.",
      "Capacity is the number of colour values divided by 8, minus 2 bytes for the length: 574 bytes for our picture.",
      "A key can pick which values carry the bits, so that the message is not sitting in the first rows.",
      "Other carriers work the same way: text, sound, file metadata, bytes after the end of a file, timing.",
    ],
    review: [
      {
        id: "capacity",
        question: "A picture has 100 colour values. At one bit per value and a 16-bit length, how many whole bytes can it hold?",
        options: ["12", "10", "11", "100"],
        answer: 1,
        why: "100 values are 100 bits. Take away 16 for the length: 84 bits. 84 divided by 8 is 10 and a half, so 10 whole bytes.",
      },
      {
        id: "read-order",
        question: "In what order does the reader take things out of a stego picture without a key?",
        options: [
          "The message, then its length",
          "The first 16 last bits as the length, then that many bytes of last bits",
          "Every pixel's top bit",
          "The whole picture in one go",
        ],
        answer: 1,
        why: "The reader does not know the length yet, so the length must come first, in a fixed place, followed by the message.",
      },
      {
        id: "key-use",
        question: "What does the key do when bits are spread with a key?",
        options: [
          "It encrypts each bit",
          "It decides which values carry which bits, so that without it nobody knows where to read",
          "It makes the picture bigger",
          "It hides the length",
        ],
        answer: 1,
        why: "The key shuffles the order of the places. Bit i goes to place order[i]. A reader with a different key reads other places and gets noise.",
      },
      {
        id: "quarter",
        question: "You hide 9 bytes in our picture. Roughly how many of its 4608 values change?",
        options: ["All of them", "About half of the 88 that carry a bit", "None", "9"],
        answer: 1,
        why: "88 values carry a bit, and each already held the right bit half of the time, so about half change. We measured 43.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the hiding and reading functions yourself and get \"MEET AT 6\" back out of a picture.",
    minutes: 15,
    learned: [
      "You wrote the last-bit swap (AND with 254, then OR the bit), turning bytes into bits and back, hiding and reading.",
      "You spread the bits over places that a key picks.",
      "The bit order must match on both sides: top bit first.",
      "Your hiding code is a toy: the shuffle is not a secure generator and nothing here is encrypted.",
    ],
    review: [
      {
        id: "and-254",
        question: "What does value & 254 do to a colour value?",
        options: ["Clears the last bit", "Sets the last bit", "Doubles the value", "Flips every bit"],
        answer: 0,
        why: "254 is 11111110. An AND keeps the top seven bits and zeroes the last one, so the new bit can be ORed in.",
      },
      {
        id: "or-only",
        question: "You hide a bit with value | bit. When does it go wrong?",
        options: [
          "Never",
          "When the bit is 0 and the value is odd, because OR cannot turn a 1 into a 0",
          "When the bit is 1",
          "When the value is above 200",
        ],
        answer: 1,
        why: "OR can only turn bits on. To write a 0 you must clear the last bit first.",
      },
      {
        id: "garbage",
        question: "Your reader gives garbage for a picture you know is good. What do you check first?",
        options: [
          "That hiding and reading use the same bit order and the same start place",
          "That the picture is large enough",
          "That the message is in English",
          "That the picture is a PNG",
        ],
        answer: 0,
        why: "Writer and reader must agree on bit order, where the length starts and the order of places. A mismatch gives plausible-looking noise.",
      },
      {
        id: "toy",
        question: "Why is the key spread of this level only a toy?",
        options: [
          "The generator behind the shuffle is simple and can be worked out, and nothing is encrypted",
          "It uses too many bits",
          "Keys must be words",
          "It only works for 9 bytes",
        ],
        answer: 0,
        why: "The shuffle comes from a small number generator that is not meant to resist anyone. Real tools use a keyed cryptographic function, and they encrypt first.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Seal a message before hiding it, know what destroys it, and say where hiding is used for good and for harm.",
    minutes: 14,
    learned: [
      "Encrypt first, then hide. A found message is then only noise, and the plain-text pattern in the bits is gone.",
      "AES-256-GCM with the picture's upper bits as associated data rejects a damaged or swapped picture instead of giving garbage.",
      "Last-bit messages do not survive JPEG, resizing, most brightness changes or cutting from the top. A real encoder keeps about half the last bits.",
      "Last-bit hiding can be detected, which the next lesson covers, and marks that must survive use other methods.",
      "Defenders re-encode what they receive, which destroys this kind of payload.",
    ],
    review: [
      {
        id: "encrypt-first",
        question: "Why seal the message before hiding it?",
        options: [
          "To make the picture smaller",
          "So that a found payload gives nothing away and sealed bytes look like noise",
          "Because hiding needs a key",
          "To avoid the length field",
        ],
        answer: 1,
        why: "Hiding hopes nobody looks. If somebody does, encryption is what protects the content, and ciphertext also has no letter-shaped pattern in its bits.",
      },
      {
        id: "jpeg",
        question: "You save a stego picture as a JPEG at quality 90. What is left of the hidden bits?",
        options: ["All of them", "About half, which is what chance gives", "None", "The first row"],
        answer: 1,
        why: "JPEG rounds away fine detail, last bits included. Afterwards each last bit matches the old one about half the time, which is no information.",
      },
      {
        id: "brighter",
        question: "A picture is made 2 brighter. Why can the message survive, when 1 brighter kills it?",
        options: [
          "Adding an even number leaves every last bit unchanged, adding 1 flips all of them",
          "2 is a prime number",
          "The picture is 2 times smaller",
          "It cannot survive",
        ],
        answer: 0,
        why: "The last bit is the parity of the value, and adding 2 keeps parity. Adding 1 flips every one. Values that reach 255 and get clipped would still be damaged.",
      },
      {
        id: "defender",
        question: "What is a simple defence against last-bit hiding in uploaded pictures?",
        options: [
          "Rename the files",
          "Re-encode every upload, for example resize and save again as JPEG, so the last bits change",
          "Block pictures",
          "Check the file name",
        ],
        answer: 1,
        why: "Re-encoding rewrites the pixels and destroys a fragile payload. It does not stop payloads built to survive, so it is one layer among others.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["lsb", "stegoseal"],
  exercises: ["set-low-bit", "text-to-bits", "hide-bits", "bits-to-bytes", "reveal", "hide-at"],
  levels,
  glossary,
  references,
}
