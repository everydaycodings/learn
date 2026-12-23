import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  forensic: { term: "Forensic watermark", definition: "An invisible mark added to the picture and sound that names one viewer, device or session, not the film. It is read from a leaked copy to find where the leak came from. It does not stop copying." },
  analoghole: { term: "Analog hole", definition: "The moment a protected film must be turned into light and sound a person can see and hear. A camera pointed at the screen, or a recorder on the cable, copies what is shown, whatever the encryption was." },
  session: { term: "Session ID", definition: "A number the service gives one viewing session, kept in the service's own table together with the account and device. On its own it tells an outsider nothing. In this lesson it has 24 bits, so about 16.7 million values." },
  variant: { term: "Variant", definition: "One of several copies of the same segment that look and sound the same but carry different invisible marks. With two variants they are called A and B." },
  abmark: { term: "A/B watermarking", definition: "Each segment is made twice, with mark A and with mark B. The service picks one per segment for each viewer, so the viewer's sequence of A and B spells a number." },
  cdn: { term: "CDN", definition: "Content delivery network: many servers close to viewers that keep copies of the film's files and send them out. Here, cdn.example.com." },
  edge: { term: "Edge", definition: "The CDN server a viewer's player actually talks to. It can choose which file to send for a request." },
  frame: { term: "Frame (of bits)", definition: "In this lesson, the 32 bits that are spelled out along the segments: 24 bits of session ID followed by 8 bits of check. Not a video frame." },
  crc: { term: "CRC-8", definition: "A check number of 8 bits worked out from some bytes by shifting and XOR. If the bytes change, the check number almost always changes. Here it is the polynomial 7 version the catalogue calls CRC-8/SMBUS." },
  vote: { term: "Majority vote", definition: "Reading the same bit several times and taking the answer most readings agree on. A tie means no answer." },
  collusion: { term: "Collusion", definition: "Two or more viewers comparing or mixing their copies, so that the mark in the result belongs to none of them alone." },
  tardos: { term: "Tardos code", definition: "A family of codes, from Gábor Tardos, designed so that a coalition of some size can be traced to at least one member with a small chance of accusing an innocent person. Each user's codeword is drawn at random from secret biases." },
  revoke: { term: "Revoke", definition: "Stop serving an account or device: refuse its next license request or token. It cannot reach into a license already issued." },
}

const references: Reference[] = [
  { title: "ETSI TS 104 002 V1.1.1 (2023-08): DASH-IF Forensic A/B Watermarking", href: "https://www.etsi.org/deliver/etsi_ts/104000_104099/104002/01.01.01_60/ts_104002v010101p.pdf", note: "The open specification for the delivery side: two variants of each segment, a watermark token that the player carries to the CDN edge, and the edge picking A or B per segment. The lesson's description of server-driven A/B watermarking, the token and the bit sequence is read from this document. It does not say how the marks themselves are made." },
  { title: "DASH-IF: Forensic A/B watermarking published as ETSI TS 104 002", href: "https://dashif.org/news/watermarking-final", note: "The announcement: released as a candidate specification in June 2023 and published by ETSI on 28 August 2023." },
  { title: "Gábor Tardos: Optimal probabilistic fingerprint codes, Journal of the ACM 55(2), May 2008", href: "https://doi.org/10.1145/1346330.1346335", note: "The paper behind Tardos codes. Only its bibliographic record (Crossref) was opened, not the full text. The lesson says no more about it than the abstract of the next entry." },
  { title: "Nuida, Hagiwara, Watanabe, Imai: Optimization of Memory Usage in Tardos's Fingerprinting Codes", href: "https://arxiv.org/abs/cs/0610036", note: "Its abstract says that Tardos codes resist collusion and that their length is asymptotically minimal in the number of colluders." },
  { title: "CRC RevEng catalogue: CRC-8/SMBUS", href: "https://reveng.sourceforge.io/crc-catalogue/1-15.htm", note: "Width 8, polynomial 0x07, start 0, no reflection, check value 0xf4 for the text 123456789. The lesson's check uses exactly this value." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say why a service marks every viewer's copy, what the mark names, and how two variants of each segment can spell a number.",
    minutes: 12,
    learned: [
      "Encryption cannot stop a camera pointed at a screen, so a service adds a second line: a way to find out whose copy leaked.",
      "A forensic watermark is invisible and names a session, device or account, not the film.",
      "It can be added in the player or on the server side. A/B watermarking works on the server side: each segment exists twice, and the viewer's sequence of A and B spells a number.",
      "Alice's session number becomes 24 bits plus an 8-bit check, laid along the segments.",
    ],
    review: [
      { id: "q1", question: "Why is encryption not enough to stop a film leaking?", options: ["Encryption is easy to break.", "At some point the film must be shown as light and sound, and a camera or recorder can copy that.", "Players do not support it."], answer: 1, why: "The CDM decrypts so that Alice can watch. Whatever she can see and hear, a camera can copy. Protection can make this harder, but it cannot remove the step." },
      { id: "q2", question: "What does a forensic watermark identify?", options: ["The film, so every copy of Lighthouse looks alike to a detector.", "The viewer's session, device or account.", "The country of the viewer's bank."], answer: 1, why: "The point is to tell Alice's copy from Bob's. The film is already known: it is the film that leaked." },
      { id: "q3", question: "In A/B watermarking, how does a viewer's number get into the video?", options: ["The player draws it on the picture.", "Each segment exists in two marked variants, and the service sends the viewer A or B for each segment, so the sequence of letters spells the number.", "The number is written in the file name."], answer: 1, why: "The marks live in the pictures of the two variants. The viewer's number lives only in which of the two the service chose, segment after segment." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a session number into a sequence of A and B, work out the cost, and read an ID back from a damaged leak.",
    minutes: 13,
    learned: [
      "The service sends the sequence either through a manifest written for each session, or through a token that lets the CDN edge choose.",
      "32 bits repeated along a long event can be read by majority vote even when many segments are cut or unreadable. The check stops a wrong reading from naming someone.",
      "Lighthouse has 8 segments, so one bit each gives 8 bits: too short for 32. A longer event, or more variants per segment, is needed.",
      "Every marked segment is stored once per variant, so two variants mean twice the storage.",
    ],
    review: [
      { id: "q1", question: "Lighthouse has 8 segments of 6 seconds and two variants of each. What is the most it can spell?", options: ["8 bits, which is too short for a 32-bit frame.", "32 bits.", "48 bits, one for each second."], answer: 0, why: "One bit per segment, 8 segments. With two variants, 8 bits can tell 256 values apart and leave nothing for a check." },
      { id: "q2", question: "The five repeats of one bit read A, B, B, ?, A. What does the reader do?", options: ["Says B, because the last real reading wins.", "Says A.", "Says the bit is unknown, because two readings say A and two say B."], answer: 2, why: "A tie is no answer. Making one up could put a wrong bit into an ID. If a bit stays unknown, the reader names no one." },
      { id: "q3", question: "What does the check at the end of the frame protect against?", options: ["Naming the wrong person from a misread frame. A wrong frame passes the check only 1 time in 256.", "A pirate cutting segments out.", "Someone seeing the mark."], answer: 0, why: "The check cannot rebuild lost bits. It only lets the reader see that what it read does not fit together, and then say nothing." },
      { id: "q4", question: "A service stores two variants of every segment. What does that cost?", options: ["Nothing: the CDN picks one and discards the other.", "Twice the storage for the marked segments, and twice the cache space on the CDN.", "Half the storage."], answer: 1, why: "Both variants must exist in advance, because the CDN picks per request. Each is a separate file, and each is cached separately." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the frame, the schedule and the reader, and say what each one does when the copy is damaged.",
    minutes: 13,
    learned: [
      "A CRC-8 is a short loop of shifts and XORs over the ID's bytes.",
      "The reader votes for each bit, returns nothing for a tie, and prints no ID unless every bit is known and the check holds.",
      "Counting agreement with each known session is a second way to read a leak, and it works when the plain reader gives up.",
      "The number of segments needed is the bits divided by the bits per segment, rounded up.",
    ],
    review: [
      { id: "q1", question: "A vote function returns 0 when A and B are tied. What goes wrong?", options: ["Nothing: a tie is as good as an A.", "The reader invents a bit, and a wrong frame may reach the check as if it were read.", "The listing fails to compile."], answer: 1, why: "A tie and an empty reading are no information. Returning -1 keeps them out of the ID, so the reader can say that it does not know." },
      { id: "q2", question: "33 bits are to be spelled with 4 variants per segment (2 bits each). How many segments?", options: ["16", "17", "33"], answer: 1, why: "33 / 2 is 16.5, and the half-used 17th segment still has to be sent." },
      { id: "q3", question: "The leak has no unknown bits, but the check does not match. What should the reader print?", options: ["The ID it read, marked uncertain.", "The nearest known ID.", "No ID."], answer: 2, why: "The service would act on an accusation. A reading that does not fit its own check has some wrong bit, and no one can tell which." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say what real systems add to this toy, see two leakers defeat the plain code, and say what a service does with a trace.",
    minutes: 13,
    learned: [
      "A real system keeps the bit positions secret, and needs a code that survives collusion, such as a Tardos code. Plain repetition does not.",
      "Two mixed copies give no ID, and a nearest-session search can name strangers ahead of the leakers when the database is large.",
      "A trace is evidence to check, not a verdict: for a live stream the service can refuse the next key, and for a film it can close the account.",
      "ETSI TS 104 002 standardises the delivery side: the token, the sequence and the edge's choice.",
    ],
    review: [
      { id: "q1", question: "Alice and Bob take turns, segment by segment. What does the plain reader do?", options: ["Names Alice, because she leaked first.", "Names Bob.", "Reads a mixed frame, the check fails, and it names no one."], answer: 2, why: "Half of each bit's repeats come from each leaker, so some bits come from Alice and some from Bob. The check fails. With 2000 sessions a nearest-session search puts two strangers ahead of both of them." },
      { id: "q2", question: "Why must a service not accuse the session at the top of the list without a margin?", options: ["Somebody is always at the top, even when they leaked nothing. Their agreement may be chance.", "The top session is always the pirate.", "The list is sorted wrongly."], answer: 0, why: "In the lab, a stranger agrees with 130 of 160 segments just by luck, because only 32 bits are really different." },
      { id: "q3", question: "A pirate re-streams a live event. How can the service act in time?", options: ["Revoke a license that was already issued.", "Trace the stream to a session, then refuse that session's next license for the next key and close the account.", "Change the film."], answer: 1, why: "An issued license cannot be taken back, but a live stream changes its key every few minutes (10 in the license-servers toy), and the next key needs a new license." },
    ],
  },
]

export const meta: LessonMeta = { langs, code: ["ab-variants"], exercises: ["variant-for", "crc8", "vote", "matches", "segments-needed"], levels, glossary, references }
