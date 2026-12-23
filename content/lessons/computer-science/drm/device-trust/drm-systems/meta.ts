import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  drmsystem: { term: "DRM system", definition: "A complete product for protecting video: the software on the device (the CDM), the format of its licenses, the server software that makes them, and the rules it can enforce. Widevine, PlayReady and FairPlay are the three big ones." },
  cenc: { term: "cenc", definition: "The Common Encryption scheme that uses AES-128 in counter mode on every protected byte." },
  cbcs: { term: "cbcs", definition: "The Common Encryption scheme that uses AES-128 in CBC mode on a pattern of blocks, one encrypted for every nine left clear in video. One cbcs file can be played by Apple, Widevine and PlayReady 4.0 clients." },
  kid: { term: "Key ID", definition: "A 16-byte public label for a content key. A player asks the license server for the key by this name." },
  pssh: { term: "pssh box", definition: "A box in an MP4 file that holds a system ID and data for that system. A player passes it to its DRM system to start a license request." },
  systemid: { term: "System ID", definition: "A 16-byte number that names one DRM system inside a file or a manifest. Widevine's is edef8ba9-79d6-4ace-a3c8-27dcd51d21ed." },
  keysystem: { term: "Key system", definition: "The text a web page gives the browser to name a DRM system, such as com.widevine.alpha. It is not the same thing as the system ID." },
  initdata: { term: "Init data", definition: "The small piece of data a player hands to a DRM system to start a license request. In MP4 it is a pssh box. FairPlay uses an address in the playlist instead." },
  protobuf: { term: "Protobuf", definition: "A compact way to write named fields as bytes. Each field is a tag (the field number times 8, plus a kind), then its value. Widevine's pssh data is a protobuf." },
  guid: { term: "GUID", definition: "A 16-byte identifier written as groups of 4, 2, 2, 2 and 6 bytes, like 7c745cac-571c-f7d7-4128-e25c83c9a84e. Microsoft stores the first three groups with their bytes in reverse order." },
  littleendian: { term: "Little-endian", definition: "Writing a number with its lowest byte first. The number 554 in 4 bytes is 2a 02 00 00. A pssh box does the opposite and writes the highest byte first." },
  pro: { term: "PlayReady Object", definition: "The wrapper for a PlayReady Header: a length, a record count, and records of type, length and value. All its numbers are little-endian." },
  prh: { term: "PlayReady Header", definition: "A small XML document, stored as UTF-16 text, that names the key IDs of a piece of content and the address to ask for a license." },
  utf16: { term: "UTF-16", definition: "A way to store text with two bytes for each letter (for plain English letters, the letter and then a zero byte)." },
  base64: { term: "Base64", definition: "A way to write bytes as letters and digits so they fit in text. Every 3 bytes become 4 characters; 16 bytes become 24 characters ending in two equals signs." },
  skd: { term: "skd://", definition: "The address scheme in a FairPlay key line of an HLS playlist. What follows skd:// is chosen by the service." },
  spc: { term: "SPC", definition: "Server playback context: the message FairPlay on the device sends to the service's key server to ask for a key." },
  ckc: { term: "CKC", definition: "Content key context: the key server's answer to an SPC, holding the content key and IV in a form only the device can use." },
  cpix: { term: "CPIX", definition: "Content Protection Information Exchange: an XML document format from the DASH Industry Forum for passing key IDs, keys and per-system signalling between the tools of one service." },
  keyprovider: { term: "Key provider", definition: "The service's own software that makes or looks up content keys, hands them to the packager, and gives the same keys to the license servers." },
  multidrm: { term: "Multi-DRM", definition: "Serving one film to all three DRM systems: one set of encrypted segments (or one per scheme), one label for each system, and one set of keys behind them." },
}

const references: Reference[] = [
  { title: "Microsoft: PlayReady Header Specification", href: "https://learn.microsoft.com/en-us/playready/specifications/playready-header-specification", note: "The PlayReady Object, headers 4.0 to 4.3, the KID as a little-endian GUID in base64. Its examples are the test values of the lesson's code." },
  { title: "Microsoft: PlayReady Content Encryption Modes", href: "https://learn.microsoft.com/en-us/playready/packaging/content-encryption-modes", note: "cbcs from PlayReady client 4.0, the ALGID attribute, and the rule that one key must never be used in both CTR and CBC." },
  { title: "W3C: ISO Common Encryption EME Initialization Data Format", href: "https://www.w3.org/TR/eme-initdata-cenc/", note: "The common pssh box: version 1, the common system ID, no data." },
  { title: "DASH-IF: Content Protection Information Exchange Format (CPIX) 2.3", href: "https://dashif.org/docs/CPIX2.3/Cpix.html", note: "The elements, the key encryption scheme and the mandatory algorithms." },
  { title: "Apple: FairPlay Streaming Overview (2016)", href: "https://developer.apple.com/streaming/fps/FairPlayStreamingOverview.pdf", note: "The SPC and CKC exchange as Apple describes it publicly. The SDK with the message formats is for Apple Developer Program members." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why one film needs a label for each DRM system, and which packaging choices leave which devices out.",
    minutes: 12,
    learned: [
      "Widevine (Google), PlayReady (Microsoft) and FairPlay (Apple) are three separate DRM systems. Each device family ships one or two of them.",
      "A film is encrypted once. The segments are the same for every system. Only a small label next to them, the init data, differs.",
      "A device plays only if the packaging signals a system it has and encrypts with a scheme it can decrypt.",
      "One cbcs set covers most devices. Older PlayReady 3 devices need a cenc set too, which doubles the stored video.",
    ],
    review: [
      {
        id: "i1", question: "Lighthouse is packaged as cbcs with labels for Widevine and PlayReady only. Alice's iPhone does not play it. Why?",
        options: ["The iPhone cannot decrypt cbcs", "There is no FairPlay label, so the iPhone finds no key line it can use", "The segments are different for Apple", "Widevine blocks Apple devices"], answer: 1,
        why: "The iPhone uses FairPlay and cbcs is what FairPlay plays. The packaging simply never says how to ask a FairPlay server for the key. The segments are the same for every system.",
      },
      {
        id: "i2", question: "What differs between what a Widevine phone and a PlayReady TV download for the same film?",
        options: ["The encrypted segments", "Nothing but the label they read: the segments are shared", "The key ID", "The number of segments"], answer: 1,
        why: "The segments are encrypted once. Each system reads its own label, then asks its own license server for the same key.",
      },
      {
        id: "i3", question: "Bob's TV has PlayReady 3 and decrypts only cenc. Lighthouse is cbcs with all three labels. What fixes it?",
        options: ["Add a fourth label", "Add a second set of segments encrypted with cenc", "Raise the video bitrate", "Move the license server"], answer: 1,
        why: "The TV finds its PlayReady label but cannot decrypt cbcs. A cenc set, with its own key, gives it something it can play. The price is a second copy of every segment.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow each system's init data byte by byte, and say where the key ID changes order.",
    minutes: 13,
    learned: [
      "The common pssh box is version 1 and lists the key IDs. Widevine's is version 0 with the key ID inside a protobuf. PlayReady's holds a PlayReady Object with an XML header.",
      "PlayReady writes the first three groups of the key ID backwards (a GUID in little-endian order) and then base64. Every other system uses the order in the file.",
      "FairPlay has no pssh. The playlist has a skd:// address, and the device and the key server exchange an SPC and a CKC.",
      "An HLS playlist or a DASH manifest holds one entry per system. A player uses the entries it recognises and ignores the rest.",
    ],
    review: [
      {
        id: "h1", question: "Lighthouse's key ID is 7c745cac571cf7d74128e25c83c9a84e. Which hex is inside the PlayReady Header's VALUE, before base64?",
        options: ["7c745cac571cf7d74128e25c83c9a84e", "ac5c747c1c57d7f74128e25c83c9a84e", "4ea8c9835ce22841d7f71c57ac5c747c", "ac5c747c571cf7d74128e25c83c9a84e"], answer: 1,
        why: "The first group of 4 bytes, the next 2 and the next 2 are each reversed, and the last 8 bytes stay. Option 3 reverses all 16 bytes. Option 4 reverses only the first group.",
      },
      {
        id: "h2", question: "How many bytes is the Widevine data of the lesson: a key ID field, a content ID of 10 letters and a scheme field?",
        options: ["16", "36", "68", "52"], answer: 1,
        why: "18 bytes for the key ID field (tag, length, 16 bytes), 12 for the content ID field and 6 for the scheme field: 36. The whole box is 68 bytes because its own header takes 32.",
      },
      {
        id: "h3", question: "Why does the common pssh box use version 1 while Widevine's uses version 0?",
        options: ["Version 1 is newer and always better", "Version 1 lists the key IDs in the box itself, which suits a system with no data of its own", "Version 0 is for Apple", "They use different encryption"], answer: 1,
        why: "The common system has no data, so its box lists the key IDs directly. Widevine puts its key ID inside its own data, so the box does not need the list.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the common, Widevine and PlayReady init data for a key ID, and read a PlayReady one back.",
    minutes: 14,
    learned: [
      "Swapping the key ID is three reversals. Swapping twice undoes it, so one function does both directions.",
      "A pssh box counts its own 8 header bytes in its size. A PlayReady Object counts its 10 head bytes, and its numbers go lowest byte first.",
      "UTF-16 doubles the length of plain text, so a 272-letter header is 544 bytes and the Object is 554.",
      "A reader of someone else's file checks every length against the bytes left and refuses anything that does not fit.",
    ],
    review: [
      {
        id: "b1", question: "A PlayReady Header has 100 letters. What does the length field of its PlayReady Object say?",
        options: ["100", "110", "200", "210"], answer: 3,
        why: "UTF-16 stores 2 bytes per letter, so the text is 200 bytes. The length counts the whole object, including its 10 head bytes: 210.",
      },
      {
        id: "b2", question: "Why is the tag for Widevine's content_id (field 4, text) the byte 22 in hex?",
        options: ["It is the 22nd field", "The tag is the field number times 8 plus the kind: 4 times 8 plus 2 is 34, which is 22 in hex", "22 is the length", "It is a checksum"], answer: 1,
        why: "A protobuf tag packs the field number and the kind of value into one number. Kind 2 means a length and then bytes.",
      },
      {
        id: "b3", question: "Why does a reader compare every length field with the bytes that are left?",
        options: ["To save time", "The file came from someone else, and a length that lies would send the reader past the end or into other data", "The lengths are always wrong", "To find the key"], answer: 1,
        why: "Init data is read before anything is trusted. A wrong length is either damage or an attack, and the safe answer is to refuse the data.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Plan the packaging of a real service, share keys with CPIX, and find the classic KID byte-order bug.",
    minutes: 14,
    learned: [
      "One cbcs set covers Apple, Widevine and PlayReady 4.0 clients. Adding a cenc set for older PlayReady devices costs a second copy and needs its own key.",
      "A key provider hands the same keys to the packager and the license servers. CPIX is the XML format for key IDs, keys and per-system signalling between them.",
      "A key inside a CPIX document is encrypted with a document key, which is encrypted for each recipient. A document without that protection has the key in the clear.",
      "Writing the PlayReady KID without the swap gives a header that looks right and names a different key. The failure says nothing about byte order.",
    ],
    review: [
      {
        id: "e1", question: "A service packages the same film as cbcs and as cenc. Why must the two sets use different keys?",
        options: ["Different keys are faster", "PlayReady says a client given both a CTR and a CBC license for one key would not work, and an attacker with both copies could decrypt more easily", "Apple requires it", "The key ID would collide"], answer: 1,
        why: "Microsoft's packaging guide gives both reasons: a functional one and a robustness one. Using separate keys avoids both.",
      },
      {
        id: "e2", question: "What does a CPIX document without a DeliveryDataList contain?",
        options: ["Nothing at all", "Content keys in the clear, with no encryption", "Keys encrypted with a default key", "Only key IDs"], answer: 1,
        why: "The spec says the keys are delivered in the clear when that list is missing, and calls it not recommended. A document with no key in it, such as a request, is safe to pass around.",
      },
      {
        id: "e3", question: "A packager and a license server both forget the PlayReady byte swap. Everything plays in testing. Why is it still a bug?",
        options: ["It is not a bug", "The two mistakes cancel, but the header no longer matches Microsoft's examples, so any other PlayReady tool or server will look up the wrong key", "The base64 is too long", "The device clock is wrong"], answer: 1,
        why: "Two sides that agree on a wrong convention work together and nowhere else. A second packager, a vendor's license server or a new key store breaks it.",
      },
    ],
  },
]

export const meta: LessonMeta = { langs, code: ["pssh-build", "multi-drm"], exercises: ["guid-swap", "common-pssh", "widevine-data", "playready-value", "object-head", "can-play"], levels, glossary, references }
