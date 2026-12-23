import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  container: { term: "Container", definition: "A file format that holds the pieces of a video: the compressed pictures, the compressed sound, and the labels that say which piece is which and when it plays. MP4 is a container." },
  codec: { term: "Codec", definition: "The method that squeezes pictures or sound into fewer bytes, and unsqueezes them again. H.264 is a codec for pictures. A container does not care which codec made the bytes it holds." },
  box: { term: "Box", definition: "The unit of an MP4 file: a size, a type of four letters, and then the contents. Some boxes hold other boxes. Older documents call it an atom." },
  bigendian: { term: "Big-endian", definition: "Writing a number with its biggest digit first, the way we write 752. A 4-byte number in an MP4 has the byte that counts 16,777,216 first and the byte that counts 1 last." },
  fourcc: { term: "Type (four-character code)", definition: "Four bytes read as four letters that name a kind of box, such as moov or mdat. A player that meets a type it does not know skips the box by its size." },
  container_box: { term: "Container box", definition: "A box whose contents are only other boxes, such as moov or moof. A box that is not one holds data directly and is called a leaf." },
  fullbox: { term: "Full box", definition: "A box whose contents begin with one byte of version and three bytes of flags. The version says which layout follows. Each flag that is switched on says an optional field is present." },
  sample: { term: "Sample", definition: "One unit of a track as stored in the file: for video, the bytes of one picture (a frame). For audio, a short chunk of sound." },
  track: { term: "Track", definition: "One strand of the film, such as the video or the English audio. A track is a list of samples with times. In an MP4 each track has a trak box." },
  timescale: { term: "Timescale", definition: "The number of ticks that make one second in a track's own clock. At a timescale of 10240, one tick is 1/10240 of a second." },
  tick: { term: "Tick", definition: "One unit of a track's clock. Durations and times in an MP4 are whole numbers of ticks, so adding them never loses a fraction of a second." },
  keyframe: { term: "Key frame", definition: "A frame stored whole, so that it can be drawn without looking at any frame before it. The frames after it store only what changed. Playback can start only at a key frame." },
  init: { term: "Init segment", definition: "The first piece a player downloads: an ftyp box and a moov box that describe the tracks. It holds no pictures. Every media segment after it needs it." },
  media: { term: "Media segment", definition: "A piece of the film a few seconds long: a moof box that lists the samples, followed by the mdat box that holds them." },
  fragment: { term: "Fragment", definition: "One moof box with the mdat box that holds its samples. A fragmented MP4 is a file made of many of them. In streaming, one media segment is one fragment or a few." },
  ffprobe: { term: "ffprobe", definition: "A command-line tool from the FFmpeg project that reads a media file and prints what is in it, including the position and size of every sample." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a box is, and why a stream is cut into an init segment and small fragments.",
    minutes: 12,
    learned: [
      "A container holds the pieces of a video and the labels. A codec made the bytes inside.",
      "An MP4 is a list of boxes. Each begins with its size and four letters of type.",
      "Reading a file means adding each size to a position to find the next box.",
      "A stream sends an init segment first, then media segments that each carry their own directory.",
    ],
    review: [
      {
        id: "idea-1",
        question: "A box starts at byte 780 and its size field says 124. Where does the next box start?",
        options: ["Byte 124", "Byte 656", "Byte 904", "Byte 780 again"],
        answer: 2,
        why: "The size counts the whole box, header included, so the box ends at 780 + 124 = 904 and the next one starts there. In the test clip that is the mdat box.",
      },
      {
        id: "idea-2",
        question: "What is the difference between a container and a codec?",
        options: [
          "The container holds the pieces and their labels. The codec made the bytes of the pictures and the sound.",
          "The container squeezes the pictures. The codec holds them in a file.",
          "They are two names for the same thing.",
        ],
        answer: 0,
        why: "H.264 is a codec: it turns pictures into fewer bytes. MP4 is a container: it stores those bytes with the times and track labels around them. The same container can hold different codecs.",
      },
      {
        id: "idea-3",
        question: "Why does a stream start with an init segment that has no pictures in it?",
        options: [
          "To make the file bigger so that it looks better protected.",
          "It tells the player what the tracks are, once, so each media segment can stay small.",
          "It holds the first picture of the film.",
        ],
        answer: 1,
        why: "The init segment holds the moov box: the track list and each track's timescale. A media segment then only needs a short moof directory and its pictures.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a file box by box: header, nesting, version and flags, then how a trun finds each sample.",
    minutes: 13,
    learned: [
      "A box header is a 4-byte big-endian size and a 4-letter type. Size 1 means a 64-bit size follows. Size 0 means to the end.",
      "A plain MP4 keeps its sample table in moov. A fragmented one keeps a small table in each moof.",
      "In a trun, the first sample starts data offset bytes after the start of the moof, and each next one follows the one before.",
      "Times are counts of ticks. Divide by the timescale once, at the end.",
    ],
    review: [
      {
        id: "how-1",
        question: "A trun box says data offset 132, and its moof starts at byte 780. Where does the first sample start?",
        options: ["Byte 132", "Byte 780", "Byte 912", "Byte 904"],
        answer: 2,
        why: "The data offset counts from the start of the moof (that is what the default-base-is-moof flag says), so 780 + 132 = 912. The mdat box starts at 904 and its header takes 8 bytes, which is the same place.",
      },
      {
        id: "how-2",
        question: "A track has a timescale of 10240 and a fragment of 5 frames of 1024 ticks each. How long does the fragment last?",
        options: ["5 ms", "500 ms", "5120 ms", "1024 ms"],
        answer: 1,
        why: "5 × 1024 = 5120 ticks, and 5120 ticks at 10240 ticks per second is half a second, 500 ms. The next fragment's tfdt says 5120.",
      },
      {
        id: "how-3",
        question: "Why does a plain MP4 with its moov box at the end start slowly over a network?",
        options: [
          "The player cannot find a single sample until it has downloaded the sample table in moov.",
          "The pictures are stored backwards.",
          "The mdat box is encrypted.",
        ],
        answer: 0,
        why: "In a plain MP4 the sizes, times and positions of every sample live in moov. If moov is at the end, the player has to reach the end first. A fragmented file puts the directory of each fragment right before its samples.",
      },
      {
        id: "how-4",
        question: "Which of these is true of a box with a size field of 1?",
        options: [
          "It is empty.",
          "Its real size is a 64-bit number in the 8 bytes after the type, and its header is 16 bytes.",
          "It runs to the end of the file.",
        ],
        answer: 1,
        why: "Size 1 is a flag. It exists for boxes larger than 4 GB, which a 4-byte size cannot count. Size 0 is the one that means to the end.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a box walker and a fragment reader that cannot loop forever or read outside the data.",
    minutes: 13,
    learned: [
      "How to turn four bytes into a size without a shift overflow, and four bytes into a type.",
      "The checks every header needs: fewer than 8 bytes left, a size below the header, a size past the end.",
      "How to read the optional fields of tfhd and trun from their flags, and how to find every sample.",
      "Why a count read from a file is checked against the bytes that exist before it is used in a loop.",
    ],
    review: [
      {
        id: "build-1",
        question: "A walker reads a size of 4 and moves forward by 4. What can go wrong?",
        options: [
          "Nothing: the next box simply starts 4 bytes later.",
          "It lands inside the header it just read, reads garbage as a header, and a size of 0 would even stop it moving at all.",
          "It reads the file backwards.",
        ],
        answer: 1,
        why: "A box is never smaller than its own 8-byte header. A size below 8 means the file is damaged or hostile. A walker that accepts it can be made to read the same bytes again and again.",
      },
      {
        id: "build-2",
        question: "A trun says it has 4 billion samples, but the box is 20 bytes long. What should the reader do?",
        options: [
          "Allocate room for 4 billion samples and start reading.",
          "Compare the count with the bytes in the box, and refuse before looping.",
          "Read samples until the file runs out.",
        ],
        answer: 1,
        why: "Every number in the file is written by whoever made it. The count is checked against the box first, so a short file cannot make the reader allocate gigabytes or loop for minutes.",
      },
      {
        id: "build-3",
        question: "Why is ticks × 1000 ÷ timescale better than ticks ÷ timescale × 1000 in whole-number arithmetic?",
        options: [
          "It is not: they always give the same number.",
          "Dividing first throws away the fraction of a second, so 3000 ticks at 90000 per second would become 0.",
          "Multiplying by 1000 first makes the number smaller.",
        ],
        answer: 1,
        why: "3000 ÷ 90000 is a third of a second. In whole numbers it rounds down to 0, and 0 × 1000 is 0. Multiply first and the answer is 33 ms (33.3 rounded down).",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Check a reader against ffprobe, know what real files and players do, and answer interview questions about MP4.",
    minutes: 12,
    learned: [
      "How to compare your own parser with ffprobe, sample by sample.",
      "What damage to a size, a count or an offset does, and which damage a reader cannot see.",
      "Why a lenient player and a strict walker answer differently, and which one a security tool should be.",
      "Where the encryption information will sit: in boxes of this same structure.",
    ],
    review: [
      {
        id: "expert-1",
        question: "A reader meets a box of an unknown type with a valid size. What should it do?",
        options: [
          "Stop: an unknown type means a damaged file.",
          "Skip it by its size and carry on.",
          "Guess what it is from its size.",
        ],
        answer: 1,
        why: "The size is all a reader needs to step over a box. This is how new box types can be added to the format without breaking old players.",
      },
      {
        id: "expert-2",
        question: "The first box of a file has its size field set to 0. A walker accepts it. What does it find?",
        options: [
          "Nothing wrong: one box that takes the whole file, so it never sees moov or moof.",
          "An empty file.",
          "A syntax error in every language.",
        ],
        answer: 0,
        why: "Size 0 is legal: it means the box runs to the end of its parent. On the first box that swallows the whole file, so every box after it is hidden. The damaged copy in the lab shows it: one box seen, and the fragment reader then finds no moof.",
      },
      {
        id: "expert-3",
        question: "In an encrypted stream, which part stays readable to a player that has no key?",
        options: [
          "Nothing: the whole file is scrambled.",
          "The boxes, so it can still find every sample. Only the sample bytes inside mdat are encrypted.",
          "Only the ftyp box.",
        ],
        answer: 1,
        why: "The player needs the boxes to know where samples are and when they play, so they stay in the clear. The encryption lessons that follow add boxes with the key ID and the details of the scrambling.",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "ISO BMFF Byte Stream Format (W3C Group Note, 9 November 2026)", href: "https://www.w3.org/TR/mse-byte-stream-format-isobmff/", note: "Defines an initialization segment (one ftyp then one moov, with an mvex box inside) and a media segment (one moof then mdat boxes), the form browsers accept for streaming." },
  { title: "ISO Common Encryption Protection Scheme for ISO Base Media File Format Stream Format (W3C Group Note)", href: "https://www.w3.org/TR/eme-stream-mp4/", note: "Where the encryption boxes (pssh, tenc, saiz and saio) sit in a stream. The next lessons build on it." },
  { title: "FFmpeg formats documentation: the mov, mp4 and ismv muxer", href: "https://ffmpeg.org/ffmpeg-formats.html", note: "The movflags used to make the test clip: frag_keyframe, default_base_moof and faststart." },
  { title: "FFmpeg source: libavformat/mov.c", href: "https://github.com/FFmpeg/FFmpeg/blob/master/libavformat/mov.c", note: "An implementation, not the standard: how a widely used reader treats a size of 1 and of 0, and the flags of tfhd and trun. It clamps a size past the end of its parent instead of refusing it." },
]

export const meta: LessonMeta = {
  langs,
  code: ["mp4-walk"],
  exercises: ["box-header", "box-size", "full-box", "sample-offsets", "ticks-to-ms", "list-boxes"],
  levels,
  glossary,
  references,
}
