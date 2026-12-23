import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cenc: { term: "cenc", definition: "The Common Encryption scheme from the previous lesson: AES-128 in counter mode on every protected byte, with an 8-byte or 16-byte IV for each sample." },
  cbcs: { term: "cbcs", definition: "The Common Encryption scheme that uses AES-128 in CBC mode on a pattern of blocks: a few 16-byte blocks encrypted, a few left clear, repeated. Its name is the four letters in the schm box." },
  cbc: { term: "CBC (cipher block chaining)", definition: "A way to use AES on more than one block. Each plaintext block is XORed with the previous block of ciphertext, and then encrypted. The first block is XORed with an IV instead." },
  block: { term: "Block", definition: "16 bytes. AES works on one block at a time, and the cbcs pattern counts in blocks." },
  pattern: { term: "Pattern", definition: "Two numbers written crypt:skip. Encrypt crypt blocks, leave skip blocks clear, and repeat. The video pattern is 1:9." },
  iv: { term: "IV (initialization vector)", definition: "The 16 bytes the first block of a CBC chain is XORed with. It is stored in the open and is not secret." },
  constiv: { term: "Constant IV", definition: "One IV for every sample of a track, stored in the tenc box. It is used when the per-sample IV size is 0." },
  kid: { term: "Key ID", definition: "A 16-byte public label for a content key. A player asks the license server for the key by this name." },
  subsample: { term: "Subsample", definition: "One clear range followed by one protected range inside a sample. A video sample usually has one subsample per NAL unit." },
  nal: { term: "NAL unit", definition: "One piece of an H.264 video frame. In MP4 each starts with a 4-byte length and then one header byte." },
}

const references: Reference[] = [
  { title: "NIST SP 800-38A: Recommendation for Block Cipher Modes of Operation", href: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38a.pdf", note: "CBC, and the F.2.1 and F.2.2 test vectors (CBC-AES128) that the lesson's code is checked against." },
  { title: "Chromium: media/cdm/cbcs_decryptor.cc", href: "https://chromium.googlesource.com/chromium/src/+/refs/heads/main/media/cdm/cbcs_decryptor.cc", note: "An implementation, not the standard, but its comments quote ISO/IEC 23001-7:2016 sections 9.6.1 and 10.4.2: pattern 0:0, the partial block left clear, the chain reset for each subsample." },
  { title: "Apple: HTTP Live Streaming (HLS) Sample Encryption", href: "https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/HLS_Sample_Encryption/Encryption/Encryption.html", note: "The MPEG-TS sample encryption this pattern comes from: 16 bytes encrypted then up to 144 clear, the IV reset for each protected block, whole 16-byte blocks only." },
  { title: "Widevine: overview, supported encryption schemes", href: "https://developers.google.com/widevine/drm/overview", note: "Which platforms support cenc, cens, cbc1 and cbcs." },
  { title: "Microsoft: PlayReady content encryption modes", href: "https://learn.microsoft.com/en-us/playready/packaging/content-encryption-modes", note: "cbcs from PlayReady client 4.0, optional; cens and cbc1 not supported; never one key in both CTR and CBC." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how cbcs hides a video by encrypting one block in ten, and what that leaves readable.",
    minutes: 12,
    learned: [
      "cenc works on every protected byte. cbcs works on a pattern: at 1:9, one 16-byte block is encrypted and the next nine are left clear.",
      "Only whole 16-byte blocks are encrypted. The partial block at the end of a range stays clear.",
      "The clear blocks are readable by anyone. The encrypted ones are enough to ruin the picture, because compressed video is read in order.",
      "The same cbcs file can be played by Apple, Widevine and PlayReady devices that support it.",
    ],
    review: [
      {
        id: "i1", question: "A long video slice is encrypted with cbcs at 1:9. How much of it is encrypted?",
        options: ["One 16-byte block in every ten: 16 bytes in every 160", "Nine blocks in every ten", "All of it, but only the first 160 bytes of the file"], answer: 0,
        why: "The pattern 1:9 means 1 block encrypted, then 9 blocks clear, repeated. That is 16 encrypted bytes in every 160.",
      },
      {
        id: "i2", question: "A protected range has 407 bytes: 25 whole blocks and 7 bytes. At 1:9, what happens to the 7 bytes at the end?",
        options: ["They are encrypted together with the last block", "They stay clear, because only whole 16-byte blocks are encrypted", "They are padded to 16 bytes and encrypted"], answer: 1,
        why: "AES-CBC works on whole blocks, and cbcs adds no padding. The partial block at the end is left in the clear.",
      },
      {
        id: "i3", question: "Why can encrypting one block in ten be enough to ruin a picture?",
        options: ["Each encrypted block uses a different key", "Compressed video is read from the start of a slice, so one wrong block throws off everything after it in that slice", "The clear blocks are scrambled by the player"], answer: 1,
        why: "That is a property of compressed video, not of the cipher. Each encrypted block is unreadable without the key, and a decoder that reads garbage in the middle of a slice cannot continue correctly.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one sample through cbcs: the pattern, the CBC chain, the restart at the IV and the tenc box.",
    minutes: 13,
    learned: [
      "Inside a subsample the encrypted blocks form one CBC chain. The clear blocks between them are left out of it.",
      "The chain starts again at the IV for every subsample.",
      "A version 1 tenc box holds the pattern byte and, when the per-sample IV size is 0, a constant IV for the whole track.",
      "Widevine and PlayReady play cbcs on newer devices, and cens and cbc1 exist but are rarely accepted.",
    ],
    review: [
      {
        id: "h1", question: "At 1:9, to what is the second encrypted block of a subsample chained?",
        options: ["The IV", "The ciphertext of the first encrypted block", "The clear block just before it"], answer: 1,
        why: "The encrypted blocks form one chain with the clear blocks left out. Block 10 is chained to the ciphertext of block 0, not to block 9.",
      },
      {
        id: "h2", question: "The per-sample IV size in tenc is 0. Where does a decryptor get the IV?",
        options: ["From senc, one per sample", "From the constant IV stored in tenc, the same for every sample of the track", "From a counter that goes up by one for each sample"], answer: 1,
        why: "A size of 0 means samples carry no IV of their own. Version 1 of tenc then adds a constant IV size and the constant IV.",
      },
      {
        id: "h3", question: "A second subsample begins. What does a correct decryptor do with the chain?",
        options: ["Continues from the last ciphertext block of the first subsample", "Starts again at the IV", "Starts at 16 zero bytes"], answer: 1,
        why: "ffmpeg and Chromium both reset the chain to the sample's IV at the start of every subsample.",
      },
      {
        id: "h4", question: "How long is the version 1 tenc box of the example, and why is it longer than version 0?",
        options: ["49 bytes: it adds a constant IV size byte and the 16-byte IV", "32 bytes, the same as version 0", "40 bytes: the pattern needs 8 more"], answer: 0,
        why: "The pattern fits in the byte that version 0 left reserved. The 17 extra bytes are the IV size and the constant IV: 32 plus 17 is 49.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a cbcs decryptor: read tenc, find the encrypted runs, chain the blocks, restart per subsample and refuse bad input.",
    minutes: 15,
    learned: [
      "Read the pattern byte, the per-sample IV size and the constant IV from a version 1 tenc box.",
      "Compute the encrypted runs of a range, with the partial block and short last run handled.",
      "Decrypt a subsample as one CBC chain over its encrypted blocks, and a sample as one chain per subsample.",
      "Refuse a short IV, the ambiguous pattern 0:0 for video, and subsamples that do not add up.",
    ],
    review: [
      {
        id: "b1", question: "A sample decrypts correctly except for the first 16 bytes of its second NAL unit. What is the most likely bug?",
        options: ["The key is wrong", "The chain was not started again at the IV for the second subsample", "The pattern is 9:1 instead of 1:9"], answer: 1,
        why: "A wrong key would spoil every encrypted block. A swapped pattern would spoil blocks everywhere. A wrong starting value in CBC spoils only the first block of that chain.",
      },
      {
        id: "b2", question: "A protected range has 15 bytes. At 1:9, how many bytes are encrypted?",
        options: ["None: there is no whole block", "15, padded to a block", "16"], answer: 0,
        why: "Only whole blocks are encrypted. 15 bytes hold none, so the whole range stays clear.",
      },
      {
        id: "b3", question: "Why does the lesson's reader refuse pattern 0:0 when a sample has subsamples?",
        options: ["ffmpeg refuses it and Chromium encrypts every block, so a guess could output wrong bytes", "0:0 means the track has no key", "0:0 breaks the CBC chain"], answer: 0,
        why: "Implementations read 0:0 for video differently. A reader that refuses it never guesses, and a packager should write the pattern it means.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say exactly what cbcs hides and what it leaves readable, choose between cenc and cbcs for a service, and answer interview questions.",
    minutes: 14,
    learned: [
      "ffmpeg decrypts a cbcs file made with this lesson's code to the exact clear samples. It differs from Chromium for a short last run when crypt is more than 1.",
      "At 1:9 about a tenth of the bytes are encrypted. The rest, the sizes and any repeated first block are visible to everyone, and nothing authenticates the data.",
      "cbcs plays on Apple devices, newer Widevine devices and PlayReady 4.0 or later clients. Older devices still need cenc, with its own key.",
      "Never encrypt the same content under the same key ID and key in both CTR and CBC.",
    ],
    review: [
      {
        id: "e1", question: "Two subsamples start with the same 16 bytes. Under cbcs with a constant IV, what can someone without the key see?",
        options: ["Nothing: encrypted blocks always look unrelated", "That their first encrypted blocks are equal, so the two plaintext blocks are equal", "Both plaintext blocks"], answer: 1,
        why: "Both chains start at the same IV with the same key, so equal first blocks give equal ciphertext. The blocks themselves stay unreadable.",
      },
      {
        id: "e2", question: "A service wants one set of files for Apple, Widevine and PlayReady devices. What must it check?",
        options: ["That every target device supports cbcs: Widevine on Android 7 and later, PlayReady 4.0 and later, where support is optional", "Nothing: every player supports cbcs", "That each DRM system gets its own pattern"], answer: 0,
        why: "Support depends on the device and its version. Older devices that only know cenc need a separate set.",
      },
      {
        id: "e3", question: "May a service publish a cenc copy and a cbcs copy of the same film under the same key ID and key?",
        options: ["Yes, it saves a license", "No: Microsoft's PlayReady documentation says not to encrypt one piece of content in CTR and CBC with the same key ID and key", "Only if the IVs differ"], answer: 1,
        why: "Microsoft gives two reasons: a client that holds both licenses would not work, and an attacker with both encryptions could decrypt more easily.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["cbcs-pattern", "cbcs-decrypt"],
  exercises: ["read-pattern", "read-tenc1", "encrypted-runs", "cbc-decrypt", "decrypt-subsample", "decrypt-sample"],
  levels,
  glossary,
  references,
}
