import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  segment: { term: "Segment", definition: "A short piece of a video, a second or a few seconds, kept as its own file so a player can fetch the next one while the last one plays. The first file, the init segment, holds the setup and no pictures." },
  kid: { term: "Key ID", definition: "A 16-byte name for a content key. It travels in files and requests so everyone can say which key they mean without ever writing the key itself." },
  iv: { term: "IV (initialization vector)", definition: "A number that starts the keystream of one sample. Two samples locked with the same key must never share an IV. It is not secret, and it is stored next to the data." },
  ctr: { term: "Counter mode", definition: "A way to use AES: encrypt a counter, over and over, to get a stream of bytes, then XOR the stream into the data. Locking and unlocking are the same step, and the output is as long as the input." },
  cenc: { term: "cenc", definition: "The Common Encryption scheme that locks samples with AES in counter mode. Its sibling, cbcs, uses AES in CBC mode on a pattern of blocks." },
  pssh: { term: "pssh box", definition: "A box that says which key system can unlock the video and which key IDs it needs. A browser reads it from the init segment to know that a key is needed." },
  mse: { term: "MSE (Media Source Extensions)", definition: "The browser feature that lets a page hand a video element its data piece by piece with appendBuffer, instead of giving it one file's address." },
  eme: { term: "EME (Encrypted Media Extensions)", definition: "The browser feature that connects a video element to a key system: the page passes messages between the key system and a license server, and never sees the key." },
  jwk: { term: "JWK Set", definition: "A JSON list of keys. In Clear Key, each entry says kty \"oct\" (a plain sequence of bytes), k (the key) and kid (its name), both in base64url." },
  ticket: { term: "Ticket", definition: "A short-lived signed note from the film service saying who may get a license for which key ID. This lesson uses the HMAC-signed token of the license-servers lesson, good for 300 seconds." },
  clearkey: { term: "Clear Key", definition: "The one key system every browser must support. Its license is the key written in JSON, so it gives no protection. It exists to test and to teach." },
  moof: { term: "moof and mdat", definition: "A media segment is a moof box, which lists the samples and where they are, followed by an mdat box, which holds the samples' bytes." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Name the six jobs between a clip and a picture, say what each one makes, and say what Clear Key does and does not protect.",
    minutes: 12,
    learned: [
      "A protected video is made by six jobs in a row: package, encrypt, describe, announce, license, play.",
      "Locking changes the bytes of every sample and nothing about their sizes. The files say how it was locked and which key ID opens it, never the key.",
      "A license server hands the key over only after it has checked a ticket and a request. Clear Key hands it over in plain JSON, so it protects nothing: it is for learning and testing.",
    ],
    review: [
      { id: "q1", question: "Which of these does a locked file carry?", options: ["The content key, hidden in the pssh box", "The key ID, in tenc and pssh, and the IV of each sample", "A hash of the key, so the player can check it"], answer: 1, why: "A file names the key it needs and records how each sample was locked. The key itself only arrives in a license, after the server has checked who is asking." },
      { id: "q2", question: "A sample is 1,324 bytes clear. How long is it after counter-mode locking?", options: ["1,324 bytes", "1,328 bytes: a block of padding", "1,340 bytes: an authentication tag is added"], answer: 0, why: "Counter mode XORs a keystream into the data byte for byte. It adds no padding and no tag, which is also why it cannot notice if the bytes are changed." },
      { id: "q3", question: "Why does this lesson say Clear Key gives no protection?", options: ["Its AES is weaker than Widevine's", "The license is the key written in JSON, so anyone who can read the license has the key", "It only works on test patterns"], answer: 1, why: "The locking is real AES. The weakness is the hand-over: in Clear Key the key is plain text in a JSON file, readable in the browser's developer tools." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one clip through all six jobs and read the real boxes, bytes, manifest and license each one makes.",
    minutes: 13,
    learned: [
      "The packager keeps the samples' sizes and changes their bytes, renames vp09 to encv, writes the real name in frma, and adds tenc, pssh, saiz, saio and senc.",
      "Adding boxes to a moof moves everything after it, so trun's data offset and saio's IV offset are worked out last.",
      "The license server checks the ticket first, then the request, then whether the ticket covers the key ID, and only then looks up the key.",
      "The browser fires an encrypted event when it finds the pssh, and plays once the key status is usable.",
    ],
    review: [
      { id: "q1", question: "Segment 1 grows by 169 bytes when it is locked with 'cenc'. Where do the bytes come from?", options: ["125 bytes of saiz, saio and senc, and 44 more because the toy writes its own moof with flags for every sample", "The locked samples are 169 bytes longer", "A 169-byte tag at the end of the mdat"], answer: 0, why: "The mdat is exactly as large as before. The toy adds 17 + 8 bytes of saiz, 20 of saio and 16 + 64 of senc (125 in all), and its own moof layout is 44 bytes larger than the one ffmpeg wrote." },
      { id: "q2", question: "The license server answers 403 to a request signed with a good ticket. Which is most likely?", options: ["The ticket is for another film's key ID", "The ticket has expired", "The request was not valid JSON"], answer: 0, why: "An expired or edited ticket is 401, and a request that cannot be read is 400. 403 means the ticket is fine but does not cover the key ID asked for." },
      { id: "q3", question: "A license arrives, the key status is usable, and the picture is still noise. What is the most likely cause?", options: ["The key in the license is not the key the packager used", "The video is too small", "The manifest is missing"], answer: 0, why: "Nothing in a license says the key is the right one. A wrong key unlocks into random bytes, and the decoder rejects them. In the lab, 10 of 24 samples still begin with the right two bits by luck, and the decoder stops at the first bad one." },
      { id: "q4", question: "Why does the toy build the moof twice?", options: ["To check it", "The sizes of saiz, saio and senc change the moof's size, and trun and saio hold offsets that depend on it", "Because ffmpeg does the same"], answer: 1, why: "The data offset is the moof's size plus 8, and the IV offset counts from the moof's start. The first pass measures the size, the second writes the numbers." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the packaging and the license gate yourself, in five languages, and play the result in this page.",
    minutes: 14,
    learned: [
      "Locking one sample is one AES-CTR call, and the segment around it is four small box-building functions.",
      "A segment's extra bytes are 53 + 9n for n samples with 8-byte IVs and no subsamples, and trun's data offset is the clear moof plus that plus 8.",
      "A license gate checks in a fixed order and returns at the first problem: 401, 400, 403, 404, then the key.",
      "The same code and fixtures that the checks use played in a real browser.",
    ],
    review: [
      { id: "q1", question: "The first IV is 9f3b7a1c52d0e468. What is the IV of sample 8, the first sample of segment 2?", options: ["9f3b7a1c52d0e470", "9f3b7a1c52d0e468 again, a new segment starts over", "9f3b7a1c52d0e4a0"], answer: 0, why: "IVs count on through the whole stream: 0x68 + 8 = 0x70. Starting over would reuse the IVs of segment 1, and two samples with one IV and one key leak the XOR of their contents." },
      { id: "q2", question: "How many bytes do saiz, saio and senc add to a segment of 8 samples with 8-byte IVs and no subsamples?", options: ["64", "125", "137"], answer: 1, why: "saiz is 17 + 8 = 25, saio is 20 and senc is 16 + 64 = 80. The total is 125, and the check measures it on real segments." },
      { id: "q3", question: "A request names a key the server holds, but the ticket was issued for another film. The status is...", options: ["200: the key exists", "403: the ticket does not cover that key ID", "404: the ticket is for a key it does not know"], answer: 1, why: "The gate checks what the ticket covers before it looks in the key table. With the other order, the answers 404 and 200 would tell any ticket holder which key IDs the server holds." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say what a production pipeline adds to this toy, find which step notices each fault, and review a real deployment with a checklist.",
    minutes: 14,
    learned: [
      "Production adds a key provider, several key systems, hardware levels, key rotation, watermarking, a CDN with its own access control and monitoring. Each is a lesson of this course.",
      "Counter mode neither notices a changed byte nor hides a repeated IV. Neither failure stops playback: you find them by checking, not by running the player.",
      "A reviewer can ask the same questions of any deployment: where the key lives, who gets a license, what a license allows, and what is left when each part fails.",
    ],
    review: [
      { id: "q1", question: "Which fault does the whole player accept without complaint?", options: ["An expired ticket", "One flipped bit in a locked segment", "A pssh with the wrong key ID"], answer: 1, why: "Counter mode has no integrity check, so the player decrypts the bad byte into one wrong bit and shows it. The other two faults are caught at the license server." },
      { id: "q2", question: "A packager reuses one IV for two samples under one key. What can someone with only the locked file learn?", options: ["Nothing: the key is secret", "The XOR of the two clear samples, with no key at all", "The key itself"], answer: 1, why: "Both samples were XORed with the same keystream, so XORing the locked bytes cancels it. In the lab the two sides agree in all 64 bytes compared." },
      { id: "q3", question: "Which production part makes the toy's single 16-byte key unrealistic?", options: ["Key rotation and several quality levels, each with its own key", "The CDN", "The manifest"], answer: 0, why: "Real services lock different quality levels with different keys, change keys over time for live streams, and give the stronger keys only to devices that can protect them." },
    ],
  },
]

const references: Reference[] = [
  { title: "W3C, Encrypted Media Extensions (Working Draft, 26 November 2026)", href: "https://www.w3.org/TR/encrypted-media/", note: "Section 9.1: Clear Key, its request and license format. The abstract says the specification does not define a content protection or DRM system, and that Clear Key is the common baseline." },
  { title: "W3C Group Note, ISO Common Encryption Protection Scheme for ISO Base Media File Format Stream Format", href: "https://www.w3.org/TR/eme-stream-mp4/", note: "Content is encrypted with 'cenc' or 'cbcs'; initialization data is one or more pssh boxes; a box with the common system ID should be included." },
  { title: "DASH-IF Guidelines: Security, Clear Key content protection", href: "https://github.com/Dash-Industry-Forum/Guidelines-Security/blob/master/80-Misc.inc.md", note: "System ID e2719d58-a985-b3c9-781a-b030af78d30e, value ClearKey1.0, and dashif:laurl for the license server." },
  { title: "FFmpeg formats documentation: mov/mp4 demuxer and muxer", href: "https://ffmpeg.org/ffmpeg-formats.html", note: "decryption_key for CENC AES-128 CTR, and the muxer's encryption options. Used here as the independent check on the encrypted file." },
]

export const meta: LessonMeta = {
  langs,
  code: ["package", "license"],
  exercises: ["added-bytes", "data-offset", "iv-for-sample", "segment-url", "license-status"],
  levels,
  glossary,
  references,
}
