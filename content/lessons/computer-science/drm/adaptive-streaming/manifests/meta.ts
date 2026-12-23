import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  segment: { term: "Segment", definition: "One short piece of a stream, here 6 seconds of film, stored as its own small file so a player can fetch it by itself." },
  rendition: { term: "Rendition", definition: "One version of the whole stream at one quality, for example Lighthouse at 720p. Every rendition is cut into the same segments." },
  ladder: { term: "Bitrate ladder", definition: "The list of renditions of one stream, from the smallest and roughest to the largest and sharpest." },
  bitrate: { term: "Bitrate", definition: "How many bits of data one second of the stream needs. 2,800,000 bits per second is written 2.8 Mbit/s. A higher bitrate means a sharper picture and a bigger download." },
  manifest: { term: "Manifest", definition: "A small text file that tells a player what a stream is made of and where each piece lives. HLS calls its manifests playlists. DASH calls its one manifest an MPD." },
  hls: { term: "HLS", definition: "HTTP Live Streaming, Apple's streaming format, written down in RFC 8216. Playlists are text files that usually end in .m3u8." },
  dash: { term: "DASH", definition: "Dynamic Adaptive Streaming over HTTP, an international standard for streaming. Its manifest is one XML file, usually ending in .mpd." },
  mpd: { term: "MPD", definition: "Media Presentation Description: the XML manifest of DASH." },
  abr: { term: "Adaptive bitrate (ABR)", definition: "The player's habit of choosing a rendition again for every segment, from the speed it has measured and how much video it has stored." },
  buffer: { term: "Buffer", definition: "Video the player has already downloaded but not yet shown, counted in seconds." },
  stall: { term: "Stall", definition: "The picture freezing because the buffer ran empty before the next segment arrived." },
  xml: { term: "XML", definition: "A text format where data sits inside named tags such as <Period> ... </Period>, and tags can carry attributes like id=\"v360\"." },
  attribute: { term: "Attribute list", definition: "In HLS, a tag's settings written as NAME=value pairs separated by commas, for example BANDWIDTH=800000,RESOLUTION=640x360. A value in double quotes may contain commas." },
  relative: { term: "Relative link", definition: "An address that is not complete, such as seg_0.m4s. It is read from the folder that holds the file where it was found." },
  kid: { term: "Key ID", definition: "A 16-byte label for a content key. It says which key is needed, never what the key is. In this course the key ID of Lighthouse is 7c745cac571cf7d74128e25c83c9a84e." },
  systemid: { term: "System ID", definition: "A 16-byte label, written as a UUID, that names one DRM system, for example Widevine or PlayReady." },
  drm: { term: "DRM", definition: "Digital rights management: encrypting a stream so that only devices a service trusts, holding a license, can play it." },
}

const references: Reference[] = [
  { title: "RFC 8216: HTTP Live Streaming", href: "https://www.rfc-editor.org/rfc/rfc8216", note: "Section 8 holds the example playlists the lesson's parser is checked against. Defines the tags used here: EXT-X-STREAM-INF, EXTINF, EXT-X-TARGETDURATION, EXT-X-MEDIA-SEQUENCE, EXT-X-KEY." },
  { title: "HTTP Live Streaming 2nd Edition (draft-pantos-hls-rfc8216bis-22)", href: "https://datatracker.ietf.org/doc/html/draft-pantos-hls-rfc8216bis", note: "The current draft, an Internet-Draft dated 1 May 2026: SAMPLE-AES and SAMPLE-AES-CTR, EXT-X-SESSION-KEY, EXT-X-MAP for fragmented MP4, KEYFORMAT and KEYFORMATVERSIONS. It is a work in progress, not a final RFC." },
  { title: "DASH-IF Interoperability Points v4.3", href: "https://dashif.org/docs/DASH-IF-IOP-v4.3.pdf", note: "Segment timeline rules (@t, @d, @r), SegmentTemplate defaults, and section 7.6.2 on ContentProtection: the mp4protection scheme and cenc:default_KID." },
  { title: "DASH-IF registry of content protection system IDs", href: "https://dashif.org/identifiers/content_protection/", note: "The UUIDs for Widevine, PlayReady, FairPlay, the common PSSH system ID and Clear Key." },
  { title: "Apple Technical Note TN2454: Debugging FairPlay Streaming", href: "https://developer.apple.com/library/archive/technotes/tn2454/_index.html", note: "Shows the EXT-X-KEY line with METHOD=SAMPLE-AES, an skd:// URI and KEYFORMAT=\"com.apple.streamingkeydelivery\"." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a film is cut into small pieces at several qualities, and what the text file that describes them is for.",
    minutes: 12,
    learned: [
      "A stream is cut into segments of a few seconds, and every segment is stored at several qualities, called renditions.",
      "A manifest is a small text file that lists the renditions and where each segment lives. The player reads it first.",
      "For each segment the player picks the best rendition that fits the measured speed, keeping some of it in reserve.",
      "HLS uses many small text playlists. DASH uses one XML file. Both can also announce that the segments are locked.",
    ],
    review: [
      { id: "why-cut", question: "Why is Lighthouse stored as many 6 second segments at several qualities, and not as one big file?", options: ["So that each piece is smaller to encrypt", "So the player can change quality between any two segments and can start as soon as the first one arrives", "So nobody can copy it", "Because browsers cannot open large files"], answer: 1, why: "With one file the quality is fixed for the whole film and nothing plays until a lot has arrived. Small pieces let the player start quickly and choose again every 6 seconds. Encryption and copying have nothing to do with the cut." },
      { id: "pick", question: "The ladder offers 0.4, 0.8, 2.8 and 5.0 Mbit/s. The player measures 2 Mbit/s and keeps 20 percent in reserve. Which does it take?", options: ["0.4 Mbit/s (240p)", "0.8 Mbit/s (360p)", "2.8 Mbit/s (720p)", "5.0 Mbit/s (1080p)"], answer: 1, why: "It counts on 80 percent of 2 Mbit/s, which is 1.6 Mbit/s. The highest rung at or under that is 0.8 Mbit/s. The 2.8 Mbit/s rung would need more than the line can carry." },
      { id: "what-in-playlist", question: "What does a playlist or manifest hold?", options: ["The video itself", "The decryption key", "The renditions, the segment addresses and lengths, and whether the stream is locked", "A copy of the player"], answer: 2, why: "It is a small text file describing the stream. The video lives in the segments and the key stays with the license server. A key ID may appear in a manifest, but never the key." },
      { id: "relative", question: "The playlist at .../hls/v720/index.m3u8 has the line seg_0.m4s. Where does the player fetch it from?", options: ["From the root of the site", "From the same folder as the playlist: .../hls/v720/seg_0.m4s", "From the folder above", "It cannot know"], answer: 1, why: "A line without a scheme or a leading slash is read from the folder that holds the playlist." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Read an HLS master and media playlist and a DASH manifest line by line, find the DRM lines, and predict what a player does as the line speed changes.",
    minutes: 14,
    learned: [
      "An HLS master playlist lists renditions with EXT-X-STREAM-INF (BANDWIDTH is the peak rate, RESOLUTION, CODECS). Each points to a media playlist.",
      "A media playlist lists segments with EXTINF, names the init segment with EXT-X-MAP, and ends with EXT-X-ENDLIST when the stream is finished. A live playlist has no end tag and its window slides.",
      "A DASH manifest nests Period, AdaptationSet and Representation. A SegmentTemplate builds addresses from $Number$ or $Time$, and a SegmentTimeline lists start times with t, d and r.",
      "Protection is announced by EXT-X-KEY and EXT-X-SESSION-KEY in HLS, and by ContentProtection elements in DASH. They name a key ID and the DRM systems, not the key.",
      "A cautious player counts on only part of the measured speed and takes the smallest quality when its buffer is low. That costs average quality and avoids freezes.",
    ],
    review: [
      { id: "endlist", question: "Which line tells an HLS player that the stream is finished, so it does not need to reload the playlist?", options: ["EXT-X-TARGETDURATION", "EXT-X-MEDIA-SEQUENCE", "EXT-X-ENDLIST", "EXT-X-MAP"], answer: 2, why: "EXT-X-ENDLIST means no more segments will be added. Without it the stream is live and the player reloads the playlist about once per target duration." },
      { id: "timeline", question: "In a DASH audio track with timescale 48000, the timeline says S t=\"0\" d=\"288000\" r=\"7\". How many segments is that, and how long is each?", options: ["7 segments of 6 seconds", "8 segments of 6 seconds", "8 segments of 288000 seconds", "1 segment of 48 seconds"], answer: 1, why: "r counts the repeats after the first, so r=7 gives 8 segments. 288000 ticks at 48000 ticks per second is 6 seconds." },
      { id: "live-window", question: "A live playlist has EXT-X-MEDIA-SEQUENCE:1200 and three segments. Twelve seconds later, with 6 second segments, what is its media sequence?", options: ["1200", "1201", "1202", "1212"], answer: 2, why: "Two segments left the front of the window, and the number goes up by one for every segment removed. It never goes down." },
      { id: "kid-not-key", question: "A DASH manifest says cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\". What can a player do with that?", options: ["Decrypt the segments", "Ask for the license for that key, or notice it already holds one", "Nothing: it is a checksum", "Find the segment addresses"], answer: 1, why: "The key ID names the key the segments need. The key itself comes from a license server, only to a device that is allowed it." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the parts of a playlist reader yourself: attribute lists, links, templates, timelines and the choice of a rendition.",
    minutes: 15,
    learned: [
      "An attribute list is read with a loop, not a split on commas, because quoted values can hold commas.",
      "A relative link starts from the folder of the file that holds it. Complete links, links from the root and ../ each need their own rule.",
      "A DASH template is filled by replacing $RepresentationID$, $Number$ and $Time$, and a timeline entry with r repeats makes r + 1 segments.",
      "A reader refuses input that is not a playlist, with a reason, and does not return an empty list.",
    ],
    review: [
      { id: "split", question: "Why does splitting CODECS=\"avc1.42c01e,mp4a.40.2\" on every comma give the wrong codecs?", options: ["Commas are not allowed in playlists", "The comma inside the quotes belongs to the value, so the value is cut in two", "The value is not text", "It gives the right answer"], answer: 1, why: "A value that starts with a double quote runs to the closing quote. The comma between the two codecs is part of it." },
      { id: "dots", question: "A media playlist at https://cdn.example.com/lighthouse/hls/v720/index.m3u8 contains ../v360/index.m3u8. What address does the player ask for?", options: ["https://cdn.example.com/lighthouse/hls/v360/index.m3u8", "https://cdn.example.com/lighthouse/hls/v720/../v360/index.m3u8", "https://cdn.example.com/v360/index.m3u8", "https://cdn.example.com/lighthouse/hls/v720/v360/index.m3u8"], answer: 0, why: "Start from the folder .../hls/v720/, go up one folder to .../hls/, then add v360/index.m3u8." },
      { id: "empty", question: "What should a reader do with an empty file, or an HTML error page, where a playlist should be?", options: ["Return an empty list of renditions", "Refuse it, because the first line is not #EXTM3U, and say why", "Guess from the file name", "Treat it as a live stream"], answer: 1, why: "An empty list looks like a stream with nothing in it and hides the real problem, such as a proxy returning an error page. A clear refusal tells the operator what went wrong." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use real players and tools, find the DRM lines in real manifests, and say what a careless reader or a careless player gets wrong.",
    minutes: 13,
    learned: [
      "Real players handle far more than this lesson's readers do. Use them, and use your own reader only for checks.",
      "A manifest names the protection and the key ID. The key itself comes later from a license server, and DRM-system data sits in the init segment's pssh box (next lessons).",
      "A rule that avoids freezes has a price in quality: the margin and the buffer rule are both trade-offs, and no rule beats a drop it cannot see coming.",
      "Playlists from the network are untrusted text: check what they point to before fetching.",
    ],
    review: [
      { id: "session-key", question: "Why does an HLS master playlist sometimes carry EXT-X-SESSION-KEY?", options: ["To hold the decryption key", "So a player can fetch a license early, before it opens any media playlist", "To select the rendition", "To mark a stream as live"], answer: 1, why: "Session keys tell the player which key it will need, so it can start the license request while it is still choosing a rendition. The tag holds a pointer to the key, not the key." },
      { id: "systems", question: "In DASH, how can one AdaptationSet say it works with both Widevine and PlayReady?", options: ["One ContentProtection element lists both", "One ContentProtection element per system, each with its urn:uuid system ID", "The player tries each", "It cannot: each system needs its own manifest"], answer: 1, why: "Each DRM system gets its own ContentProtection element identified by its system ID. The mp4protection element beside them names the encryption scheme and the key ID shared by all." },
      { id: "cost-of-care", question: "On a steady 4 Mbit/s line, what does the careful player (80 percent margin, buffer rule) cost compared with the naive one?", options: ["More freezes", "Nothing", "Lower average quality: 2.2 against 2.5 Mbit/s, with no freezes in either", "Higher average quality"], answer: 2, why: "Both avoid freezes on a steady line and both settle on 720p. The careful player stays on the smallest quality for one more segment, because only 6 seconds are buffered after the first download and its rule wants 8. That one segment is the whole difference." },
      { id: "no-rule", question: "Does the careful rule (margin 80 percent plus buffer rule) avoid every freeze?", options: ["Yes, that is what the margin is for", "No: on the flapping line it still freezes for 3.6 seconds", "Yes, the buffer rule guarantees it", "Only on live streams"], answer: 1, why: "The player estimates the next segment from the last one. When the speed drops right after a measurement, the estimate is wrong, and no fixed margin covers every drop." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["hls-parse", "dash-parse", "abr-pick"],
  exercises: ["extinf", "attr-value", "resolve-url", "fill-template", "timeline", "pick-rung"],
  levels,
  glossary,
  references,
}
