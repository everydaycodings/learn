import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  watermark: { term: "Watermark", definition: "A mark added to a picture, sound or text that is meant to stay after the file is copied, resized or compressed. It says something about the file, such as who made it or which copy it is." },
  fingerprint: { term: "Fingerprint (forensic watermark)", definition: "A watermark that is different in every copy, so that a leaked copy can be traced back to the person who received it. Not the same as a hash, which is also sometimes called a fingerprint." },
  stego: { term: "Steganography", definition: "Hiding that a message exists at all, for example in the lowest bits of a picture. It aims at secrecy, and a small edit usually destroys the message." },
  signature: { term: "Digital signature", definition: "A short value made with a private key that anyone with the matching public key can check. It proves who vouches for some bytes, and it breaks if even one bit of them changes." },
  pixel: { term: "Pixel", definition: "One dot of a picture. In this lesson a picture is grey, so a pixel is one number from 0 (black) to 255 (white), its grey value." },
  key: { term: "Key", definition: "A secret number. Here it decides the pattern that is added to the picture, and only someone who knows it can look for that pattern." },
  pattern: { term: "Pattern", definition: "A list with one entry per pixel, each +1 or -1, made from a key. The same key always gives the same pattern." },
  strength: { term: "Strength", definition: "How far the mark moves every grey value. Strength 4 adds 4 or takes away 4, out of 255 steps." },
  correlation: { term: "Correlation", definition: "Multiply two lists place by place and add up the products. When the signs agree in most places the total is large, and when they are unrelated it stays near zero." },
  highpass: { term: "High-pass step", definition: "Subtract from each pixel the mean of its four neighbours (here: 4 times the pixel minus the four neighbours, to stay with whole numbers). Smooth areas and overall brightness cancel, and fine grain is what remains." },
  zscore: { term: "Score (z)", definition: "How many typical chance wobbles above zero a match is. Here z = S divided by the square root of Q, where S is the correlation and Q is the sum of squares of the grain." },
  falsealarm: { term: "False alarm", definition: "The detector says a mark is there when it is not. The limit is chosen so that this happens with a stated, tiny chance, such as 1 in a million." },
  limit: { term: "Limit (threshold)", definition: "The score above which the detector says found. It is computed from the false-alarm rate you accept, not guessed." },
  collusion: { term: "Collusion", definition: "Several recipients of differently marked copies compare or mix them to blur the marks, so that none of them can be pinned down." },
  hash: { term: "Hash", definition: "A short value computed from some bytes, such as SHA-256. Change one bit of the bytes and the hash changes completely." },
  manifest: { term: "Manifest (label)", definition: "A small record that travels with a file and says who made it and how, and holds a hash of the file. A signature over it makes it checkable." },
  c2pa: { term: "C2PA", definition: "The Coalition for Content Provenance and Authenticity: a group that publishes a standard for signed records of where a picture, video or sound came from. Its credentials are called Content Credentials." },
  synthid: { term: "SynthID", definition: "Google's watermarking tool for content made by its AI models: images, video, audio and text." },
}

const references: Reference[] = [
  {
    title: "C2PA Technical Specification, version 2.3 (January 2026)",
    href: "https://spec.c2pa.org/specifications/specifications/2.3/specs/C2PA_Specification.html",
    note: "The standard for Content Credentials. Sections 2.3.12 and 2.3.13 define hard and soft bindings, and 9.3.1 says a soft binding must not be used as a hard binding.",
  },
  {
    title: "Google DeepMind: SynthID",
    href: "https://deepmind.google/models/synthid/",
    note: "What SynthID marks (images, video, audio, text) and the verification tools Google offers.",
  },
  {
    title: "Boneh and Shaw, Collusion-secure fingerprinting for digital data (IEEE Transactions on Information Theory 44(5), 1998)",
    href: "https://crypto.stanford.edu/~dabo/pubs/abstracts/finger.html",
    note: "The classic paper on tracing leaks when several recipients combine their copies.",
  },
  {
    title: "Cox, Kilian, Leighton and Shamoon, Secure spread spectrum watermarking for multimedia (IEEE Transactions on Image Processing 6(12), 1997)",
    href: "https://ieeexplore.ieee.org/document/650120",
    note: "The paper that spread a keyed mark over a whole picture and found it again by correlation.",
  },
  {
    title: "RFC 8032: Edwards-Curve Digital Signature Algorithm (EdDSA)",
    href: "https://www.rfc-editor.org/rfc/rfc8032",
    note: "Ed25519, used here to sign the label. Section 7.1 has the test seed the listings use.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a watermark is, how it differs from hiding a message or signing a file, and watch a hidden mark get found.",
    minutes: 12,
    learned: [
      "A watermark is a faint mark spread over the whole file that is meant to survive copying and light editing.",
      "Steganography hides a message and breaks easily. A signature proves who vouches for exact bytes and breaks at one changed bit. A watermark sits between them.",
      "A secret key makes a pattern of +1 and -1, one per pixel, and the mark adds it to the picture.",
      "A detector multiplies the picture by the pattern and adds up. With the right key the total is large. With a wrong key it is near zero.",
    ],
    review: [
      {
        id: "three-things",
        question: "A file was brightened by one grey step. Which of these is most likely to still work?",
        options: ["A signature over the file's bytes", "A hash of the file stored in a label", "A watermark spread over the whole picture", "A message hidden in the lowest bit of every pixel"],
        answer: 2,
        why: "A signature and a hash cover exact bytes, so one changed value breaks them. Adding one to every value flips every lowest bit, so the hidden message is garbled. A spread mark survives a change like that.",
      },
      {
        id: "same-picture",
        question: "Why does a watermark of strength 4 not change how the picture looks?",
        options: [
          "It is stored outside the picture",
          "Every grey value moves by 4 out of 255 steps, which is smaller than the grain a camera already adds",
          "The mark only touches the corners",
          "The mark is removed when the picture is shown",
        ],
        answer: 1,
        why: "The mark is part of the picture, but each change is tiny. The picture in this lesson already has noise of 0 to 3 in every value.",
      },
      {
        id: "wrong-key",
        question: "You look for a watermark with the wrong key. What do you expect the score to be?",
        options: ["Near zero, because the pattern is unrelated to the picture", "Slightly lower than with the right key", "Negative", "The same as with the right key"],
        answer: 0,
        why: "A pattern made from another key is unrelated to the mark. Its +1 and -1 agree with the mark about half the time, so the products cancel and the total stays near zero. Without the key you cannot even tell whether a mark is there.",
      },
      {
        id: "robust-vs-fragile",
        question: "Which pairing is right?",
        options: [
          "Watermark: fragile. Signature: robust",
          "Watermark: robust. Signature: fragile",
          "Both are equally robust",
          "Both are equally fragile",
        ],
        answer: 1,
        why: "A watermark is built to survive edits. A signature is built to break at any edit, which is how it shows tampering.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the mark from key to pattern to score, see where the detection limit comes from, and see what each attack does to it.",
    minutes: 14,
    learned: [
      "The pattern comes from a scrambler applied to the key plus the place number, so the same key gives the same pattern every time.",
      "The raw sum of picture times pattern is swamped by the picture's own brightness. A high-pass step removes smooth areas first.",
      "The score z = S divided by the square root of Q says how many chance wobbles above zero the match is. Wrong keys give scores that follow the bell curve.",
      "The limit comes from the false-alarm rate you accept. For 1 in a million it is 4.75. Trying many keys needs a higher limit.",
      "Brightness, noise, rounding and painting over half leave the mark. A blur, a resize, or a cut the detector does not know about loses it.",
    ],
    review: [
      {
        id: "why-highpass",
        question: "Why does the detector high-pass the picture before multiplying by the pattern?",
        options: [
          "To make the picture look sharper",
          "Because the picture's own brightness is large and uneven, and would drown out a mark of a few grey steps",
          "Because the pattern only exists at high frequencies of the key",
          "To save time",
        ],
        answer: 1,
        why: "Without it the score of this lesson's marked picture is only 3.15, below the limit, and the unmarked picture already scores 1.98. After it, the scores are 13.66 and 0.28.",
      },
      {
        id: "limit-meaning",
        question: "The limit is 4.75. What does that number mean?",
        options: [
          "A picture scoring above it is certainly marked",
          "A picture with no mark, or marked with another key, scores above it about once in a million tries",
          "The mark has strength 4.75",
          "4.75 of the 1380 pixels carry the mark",
        ],
        answer: 1,
        why: "It is the point where the bell curve's tail is one in a million. It is a chance of a false alarm, not a proof.",
      },
      {
        id: "many-tries",
        question: "A tracer tests a leaked picture against 8 recipients and still wants a 1 in a million chance of falsely accusing anyone. What happens to the limit?",
        options: ["It stays 4.75", "It rises, to 5.16", "It falls, to 4.3", "It no longer applies"],
        answer: 1,
        why: "Each of the 8 tries gets an eighth of the budget, and a smaller tail needs a higher limit. For 8 tries the limit is 5.16 and for 25 tries it is 5.37.",
      },
      {
        id: "blur",
        question: "Why does a 3 by 3 blur remove this mark, while adding noise of up to 16 does not?",
        options: [
          "A blur is a lossy format",
          "A blur averages each pixel with its neighbours, which cancels a pattern that flips sign from pixel to pixel. Noise adds randomness that is unrelated to the pattern, so it only raises Q",
          "Noise is smaller than a blur",
          "The detector is not able to read blurred files",
        ],
        answer: 1,
        why: "The blur is the opposite of the detector's first step. Noise that has nothing to do with the pattern adds about equally to both sides of the sum and mainly makes the chance wobble larger. Noise of up to 16 took the score from 13.66 to 9.07. The blur took it to 0.24.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the pattern, the mark and the detector yourself, then trace a leak among several recipients.",
    minutes: 15,
    learned: [
      "You made a pattern from a key, added it with clipping, multiplied and added, and high-passed a picture.",
      "You joined them into a detector that returns z, and into a tracer that accuses everyone above a limit and nobody else.",
      "The pattern must be lined up with the high-passed values: the first inner pixel is at (1, 1), not at place 0.",
      "A tracer must accuse by a limit, not by the top score, because someone always has the top score.",
    ],
    review: [
      {
        id: "misaligned",
        question: "Your detector gives z near 0 on a picture you marked yourself with the right key. What do you check first?",
        options: [
          "That the pattern entries are taken at the same pixels as the high-passed values",
          "That the strength is a multiple of 4",
          "That the picture is 48 by 32",
          "That the key is a prime",
        ],
        answer: 0,
        why: "The high-passed list has no edge pixels, so entry k belongs to pixel (1, 1) plus k steps in row order. A pattern that starts at place 0 is lined up wrongly and looks like a wrong key.",
      },
      {
        id: "clip",
        question: "Why does the embedding clip every value to 0 to 255?",
        options: [
          "A grey value cannot be outside 0 to 255, and values near white or black cannot take the full mark, which weakens it a little there",
          "To make the mark stronger",
          "Because the pattern is 0 or 1",
          "Clipping is not needed",
        ],
        answer: 0,
        why: "A pixel at 254 with a +4 mark can only reach 255. This lesson's picture stays between 92 and 200, so nothing clips, but a real photo with pure white areas would lose mark there.",
      },
      {
        id: "top-score",
        question: "The tracer finds scores 1.2, 3.9 and 2.1 for three recipients, with a limit of 4.3. Who is accused?",
        options: ["Nobody", "The second recipient, because 3.9 is the highest", "All three", "The first recipient"],
        answer: 0,
        why: "Someone always has the highest score. Below the limit it is the kind of value chance produces, so accusing on it would accuse an innocent person.",
      },
      {
        id: "own-mark",
        question: "Your tracer works. Why should you still not ship this mark for real photos?",
        options: [
          "Python cannot compute z",
          "It marks single pixels, so a blur or a resize removes it, the generator is a toy, and nothing here handles files in a real format",
          "z cannot be computed on big pictures",
          "The mark is too strong",
        ],
        answer: 1,
        why: "Real systems spread the mark over larger scales so it survives resizing and compression, use a keyed cryptographic generator for the pattern, and are tested on real formats.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Trace leaks with per-recipient marks, tell a robust mark from a signed label, know what C2PA and SynthID are, and answer interview questions.",
    minutes: 14,
    learned: [
      "A fingerprint is a watermark with a different key for every recipient. A leak is traced by scoring it against every recipient's pattern and accusing only those above a limit that counts all the tries.",
      "Averaging copies cuts each colluder's score. Two colluders are caught here at strength 4, three are only partly caught, and nobody innocent is accused.",
      "A signed label breaks when one grey value changes. A watermark survives that but can be removed. Both can be cut off, so neither proves a picture is fake or real by being absent.",
      "C2PA Content Credentials are signed records. SynthID is a watermark. They answer different questions and a good system can use both.",
    ],
    review: [
      {
        id: "signed-or-marked",
        question: "A picture's signed label no longer verifies after the picture was re-saved. What can you conclude?",
        options: [
          "The picture was faked",
          "The bytes are not the ones that were signed, which tells you nothing about why",
          "The signer's key was stolen",
          "The watermark is broken too",
        ],
        answer: 1,
        why: "A signature breaks for any change, harmless or not. It only says these are not the signed bytes. It does not say the picture is false.",
      },
      {
        id: "absence",
        question: "A detector finds no watermark in a picture. What does that show?",
        options: [
          "The picture is not AI-made",
          "The picture is real",
          "Nothing certain: no mark was added, or the mark was removed or lost, or the wrong key or detector was used",
          "The picture is fake",
        ],
        answer: 2,
        why: "A mark can be lost by editing, and any picture can come from a source that never adds one. Not finding a mark is not evidence for anything.",
      },
      {
        id: "collusion-effect",
        question: "Two recipients average their copies. What happens to each one's score?",
        options: [
          "It doubles",
          "It stays the same",
          "It drops, here from 14.72 to 8.47, because each pattern now has about half its strength",
          "It becomes negative",
        ],
        answer: 2,
        why: "Averaging two copies leaves each pattern at about half strength, and mixes in the other's pattern as noise. With more colluders the scores fall further, and at 4 colluders the same copy scores 5.20, barely above the limit of 5.16.",
      },
      {
        id: "forgery",
        question: "Someone who knows the key adds your mark to a different picture. What does your detector say?",
        options: ["Not found, because the picture is different", "Found, with a score as high as for your own pictures", "An error", "Found, but with a low score"],
        answer: 1,
        why: "The detector only checks for the pattern. Here the same mark added to a flipped copy of the picture scored 13.81. A mark shows that the key was used, not that the owner made the picture.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["spread", "fingerprint"],
  exercises: ["keyed-pattern", "add-mark", "correlate", "high-pass", "detect", "trace"],
  levels,
  glossary,
  references,
}
