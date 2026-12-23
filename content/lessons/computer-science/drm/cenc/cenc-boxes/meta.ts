import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cenc: { term: "Common Encryption (CENC)", definition: "A standard (ISO/IEC 23001-7) that says how the samples in an MP4 file are encrypted and how that is described inside the file, the same way for every DRM system. The 'cenc' scheme is AES-128 counter mode over the protected bytes." },
  kid: { term: "Key ID", definition: "A 16-byte label for a content key. It is public and sits in the file, so a player can ask a license server for that key by name. It is not the key." },
  license: { term: "License", definition: "What a license server sends a player that is allowed to watch: the content key, wrapped so that only that player can open it, with the rules of use." },
  pssh: { term: "pssh box", definition: "Protection System Specific Header. A box that names one DRM system by its 16-byte system ID and may carry data only that system understands. A file can hold one for each system." },
  tenc: { term: "tenc box", definition: "Track Encryption box. It says whether the track's samples are encrypted by default, how long each sample's IV is, and the default key ID." },
  senc: { term: "senc box", definition: "Sample Encryption box. For each sample in a segment it holds the IV and, for video, the list of clear and protected ranges." },
  subsample: { term: "Subsample", definition: "One clear range followed by one protected range inside a sample, written as 'BytesOfClearData' and 'BytesOfProtectedData'. A video sample usually has one subsample per NAL unit." },
  iv: { term: "IV (initialization vector)", definition: "A value that must be different for every sample under one key. Here it is 8 bytes. It is stored in the open, in senc, and is not secret." },
  nal: { term: "NAL unit", definition: "One piece of an H.264 video frame. In MP4 each starts with a 4-byte length and then one header byte that says what kind of piece it is." },
  ctr: { term: "Counter mode (CTR)", definition: "A way to use AES as a stream cipher: encrypt a counter block that goes up by one for every 16 bytes, and XOR the result with the data. Encrypting and decrypting are the same operation." },
  keystream: { term: "Keystream", definition: "The bytes that AES makes from the counter blocks. XOR them with the data to encrypt it, and XOR again to get it back." },
  sinf: { term: "sinf box", definition: "Protection Scheme Information. It sits inside an encrypted sample entry and holds frma (the original format), schm (the scheme) and schi (scheme information, here the tenc box)." },
  saiz: { term: "saiz and saio", definition: "Two boxes that tell a reader where to find the per-sample extra data (for CENC, the same IVs and subsamples that senc holds): saiz gives each entry's size, saio gives the offset to the first one." },
  system: { term: "DRM system ID", definition: "A 16-byte value that names one DRM system, written like 1077efec-c0b2-4d02-ace3-3c1e52e2fb4b. A player looks for the pssh box with the ID of the system it implements." },
}

const references: Reference[] = [
  { title: "W3C: \"cenc\" Initialization Data Format (Group Note, 4 June 2026)", href: "https://www.w3.org/TR/eme-initdata-cenc/", note: "The pssh box layout (version 1, key ID list, data size 0), the common system ID 1077efec-c0b2-4d02-ace3-3c1e52e2fb4b, and how pssh boxes become initialization data." },
  { title: "W3C: ISO Common Encryption EME Stream Format", href: "https://www.w3.org/TR/eme-stream-mp4/", note: "Names the 'cenc' and 'cbcs' schemes, the encv and enca sample entries, tenc and schm, and says samples can be partly encrypted with subsample information. It points to ISO/IEC 23001-7, which is not free to read, for the full box definitions." },
  { title: "DASH-IF: Content protection identifiers", href: "https://dashif.org/identifiers/content_protection/", note: "The system IDs of Widevine, PlayReady and FairPlay and the common W3C ID." },
  { title: "FFmpeg n6.1.1: libavformat/movenccenc.c and libavformat/mov.c", href: "https://github.com/FFmpeg/FFmpeg/blob/n6.1.1/libavformat/movenccenc.c", note: "An implementation, not the standard. Where senc, saiz, saio and tenc bytes sit, how subsamples are written (5 clear bytes, then the rest of the NAL unit) and how one AES-CTR stream runs on across a sample." },
  { title: "NIST SP 800-38A: Recommendation for Block Cipher Modes of Operation", href: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38a.pdf", note: "Counter mode, and the F.5.1 test vector (CTR-AES128) that the lesson's code is checked against." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how one encrypted video file can be played by Widevine, PlayReady and other systems, and which bytes of it are encrypted.",
    minutes: 12,
    learned: [
      "Common Encryption fixes how samples are encrypted and described, so one encrypted file serves every DRM system. Only the license, and the pssh box that points to it, differs.",
      "The file carries a key ID, never the key. The key arrives in a license.",
      "Most of a video sample is encrypted, but the 4-byte length and 1-byte header of each NAL unit stay readable.",
      "Three boxes do the work: tenc names the key ID, pssh names a DRM system, senc lists the IVs and the clear and protected ranges.",
    ],
    review: [
      {
        id: "q1",
        question: "One file is played by a Widevine player and by a PlayReady player. What is different between the two playbacks?",
        options: ["The encrypted samples", "The pssh box each player reads and the license server it asks", "The key ID inside tenc", "The AES key size"],
        answer: 1,
        why: "The samples, the tenc box and the key ID are shared. Each system reads the pssh box that carries its own system ID and fetches the key from its own license server.",
      },
      {
        id: "q2",
        question: "Which bytes of the example video sample stay readable?",
        options: ["None: the whole sample is encrypted", "The first 5 bytes of each NAL unit: a 4-byte length and a 1-byte header", "Only the last byte", "The pssh box"],
        answer: 1,
        why: "Each NAL unit keeps its length and header byte in the clear and only the rest is encrypted. That is 5 clear bytes, then the protected payload, twice in the first sample.",
      },
      {
        id: "q3",
        question: "Where does the content key travel?",
        options: ["Inside the tenc box, next to the key ID", "Inside the pssh box, in the clear", "In the license, from the license server", "In the senc box, one per sample"],
        answer: 2,
        why: "The file holds only the key ID, which is a public label. The key comes in the license, which the server gives only to a player it trusts.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Read the bytes of pssh, tenc and senc and say how a sample's protected ranges are decrypted with one counter.",
    minutes: 12,
    learned: [
      "pssh: a system ID, in version 1 a list of key IDs, and a data blob only that system reads. The W3C common system has no data.",
      "tenc: default_isProtected, the per-sample IV size and the default key ID, inside sinf inside the encrypted sample entry.",
      "senc: for each sample an IV, and for video a list of (clear bytes, protected bytes) pairs that add up to the sample size.",
      "The counter block is the 8-byte IV followed by 8 zero bytes, and it goes up by one for every 16 bytes of protected data. It does not restart for each subsample.",
    ],
    review: [
      {
        id: "q1",
        question: "Sample 0 has two subsamples with 21 and 19 protected bytes. Where in the keystream does the second one start?",
        options: ["Block 0, byte 0", "Block 1, byte 5", "Block 1, byte 10", "Block 2, byte 0"],
        answer: 1,
        why: "21 protected bytes come before it: one whole block of 16 and 5 more. The 5 clear bytes in between use no keystream, so block 1 byte 10 would be wrong.",
      },
      {
        id: "q2",
        question: "A reader has only the senc box. What else does it need before it can read the entries?",
        options: ["The content key", "The IV size from tenc, and the sample sizes from the track", "The pssh box", "Nothing: senc says it all"],
        answer: 1,
        why: "senc does not say how long its IVs are or how long each sample is. Without the IV size the reader cannot find where one entry ends, and without the sample sizes it cannot check the subsamples.",
      },
      {
        id: "q3",
        question: "Why does every sample have its own IV?",
        options: ["So each sample can use a different key", "So that no two samples are encrypted with the same keystream", "To make the file smaller", "So the IV can be kept secret"],
        answer: 1,
        why: "Under one key, two samples with the same IV would be XORed with the same keystream, and XORing the two ciphertexts then cancels it and leaves the two plaintexts XORed together.",
      },
      {
        id: "q4",
        question: "How much data does the W3C common pssh box carry?",
        options: ["The content key", "The license server's address", "None: DataSize is 0 and only the key IDs matter", "The IVs"],
        answer: 2,
        why: "The W3C format uses pssh version 1 with the list of key IDs and sets DataSize to 0. Other systems use the Data field for what they need.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Read the boxes of a protected file and decrypt a sample, in five languages.",
    minutes: 14,
    learned: [
      "A box is a 4-byte big-endian size and 4 letters. Read tenc by position: flag at 6, IV size at 7, key ID from 8.",
      "Parse senc strictly: the count must match the samples, every entry must fit, subsamples must add up to the sample, and nothing may be left over.",
      "Decrypt with one counter-mode stream per sample, skipping the clear bytes without using keystream.",
    ],
    review: [
      {
        id: "q1",
        question: "A decryptor starts a new counter for every subsample. Which bytes of a sample come out wrong?",
        options: ["None", "Every protected range after the first", "Only the clear bytes", "The whole sample"],
        answer: 1,
        why: "The first range uses blocks from 0 either way, so it is right. Every later range should carry on where the one before stopped, but a restart gives it the start of the keystream.",
      },
      {
        id: "q2",
        question: "A 50-byte sample has subsamples that cover 49 bytes. What should a reader do?",
        options: ["Decrypt what is listed and copy the last byte", "Treat the last byte as protected", "Refuse the sample: the file is damaged or hostile", "Pad the sample with a zero byte"],
        answer: 2,
        why: "A gap means the reader would have to guess whether the byte is clear or encrypted. Any guess can output wrong bytes or read outside the sample, so the only safe answer is to refuse.",
      },
      {
        id: "q3",
        question: "tenc says the IV size is 16 but a senc was written with 8-byte IVs. What does a strict reader see?",
        options: ["A correct decryption", "Garbage sizes, which fail the check that subsamples add up to the sample", "A shorter keystream", "Nothing at all"],
        answer: 1,
        why: "Reading 16 bytes where 8 were written pulls part of the next field into the IV and misreads the subsample count and sizes. In the example the sizes come out as billions of bytes, and the sum check refuses them.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use real tools on a protected file, know what CENC does not protect, and answer the usual interview questions.",
    minutes: 12,
    learned: [
      "ffmpeg can write and read 'cenc' files; its encryptor puts 5 clear bytes in front of every NAL unit's payload and gives each sample the previous IV plus one.",
      "Counter mode gives no integrity: flipping a ciphertext bit flips the same plaintext bit, and a reused IV leaks the XOR of two plaintexts.",
      "The clear parts and the subsample sizes are visible to anyone, so they reveal the frame structure of the video.",
      "A reader of senc is a parser of untrusted input: check every length before using it.",
    ],
    review: [
      {
        id: "q1",
        question: "An attacker flips one bit in an encrypted sample in transit. What does a counter-mode decryptor produce?",
        options: ["An error", "The sample with the same bit flipped, and nothing else changed", "Noise for the whole sample", "The original sample"],
        answer: 1,
        why: "Decryption XORs the ciphertext with the keystream, so one flipped ciphertext bit flips exactly one plaintext bit. AES-CTR does not detect it.",
      },
      {
        id: "q2",
        question: "Why does an audio track's senc have no subsample lists?",
        options: ["Audio is never encrypted", "Audio samples are encrypted from the first byte to the last, so only the IV is needed", "Audio uses a different key", "Audio uses cbcs"],
        answer: 1,
        why: "With the subsample flag off, the whole sample is protected and each entry is just its IV. The example's 3 audio-style entries need 8 bytes each.",
      },
      {
        id: "q3",
        question: "What does a reused IV under one key give an observer of two samples?",
        options: ["The key", "The two plaintexts XORed together", "Nothing, the IV is public anyway", "The next IV"],
        answer: 1,
        why: "Both samples were XORed with the same keystream. XORing the two ciphertexts cancels it. In the example, two different bytes of text give the same value after XOR as their ciphertexts do.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["cenc-boxes", "cenc-decrypt"],
  exercises: ["box-header", "read-tenc", "read-subsamples", "check-subsamples", "keystream-start", "decrypt-sample"],
  levels,
  glossary,
  references,
}
