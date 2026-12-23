import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  drm: { term: "DRM", definition: "Digital rights management: the locks and rules a service puts on a film so that only people who paid can play it, on devices that follow the rules. The name covers many different systems." },
  contentkey: { term: "Content key", definition: "The secret key a film is encrypted with. It is chosen once, by the service, and it opens the film for everybody. In this lesson it is 16 bytes, written as 32 hex characters." },
  keyid: { term: "Key ID", definition: "A 16-byte label for a content key. It is stored in the film file and is not secret. A player reads it to know which key to ask for." },
  license: { term: "License", definition: "What a license server sends a device: the content key locked so that only that one device can open it, plus the rules, such as the last day the film may play." },
  cdm: { term: "CDM", definition: "Content decryption module: the part of a device that receives licenses, keeps the content key, decrypts the film and passes the pictures on. The player app asks it to decrypt, and never sees the key." },
  wrap: { term: "Wrap a key", definition: "Lock one key with another key. The wrapped key is safe to send over any network, and only someone with the wrapping key can unwrap it. This lesson uses AES key wrap, from RFC 3394." },
  devicekey: { term: "Device key", definition: "A secret key that belongs to one device. The service knows it, and the device keeps it inside its CDM. Licenses for that device are wrapped with it." },
  entitlement: { term: "Entitlement", definition: "The record of what a person is allowed to watch: a purchase, a rental or a subscription. The license server checks it before it issues a license." },
  robustness: { term: "Robustness", definition: "How hard a device makes it to reach the key or the unprotected pictures. A more robust device costs an attacker more work. No device makes it impossible." },
  analog: { term: "Analog hole", definition: "The fact that a film must be turned into light and sound for a person to watch it, and light and sound can be recorded. No lock on the file can prevent that." },
  ctr: { term: "Counter mode", definition: "A way to use AES on data of any length. AES encrypts a counter that goes 0, 1, 2 and so on, and the results are XORed with the data. Doing it again undoes it. Often written AES-CTR." },
  iv: { term: "IV", definition: "Initialisation vector: a value stored next to the encrypted data that makes the stream different from one piece to the next. It is not secret, but it must not repeat under the same key." },
  hex: { term: "Hex", definition: "A way of writing bytes with 0 to 9 and a to f: two characters for each byte, so a 16-byte key is 32 characters." },
}

const references: Reference[] = [
  { title: "W3C: Encrypted Media Extensions", href: "https://www.w3.org/TR/encrypted-media-2/", note: "Working Draft of 26 November 2026. Its abstract says it does not define a content protection or DRM system, that Clear Key is the only required baseline, and that license exchange is controlled by the web page. Its definitions give the CDM, the key system, the license and the key ID." },
  { title: "RFC 3394: Advanced Encryption Standard (AES) Key Wrap Algorithm", href: "https://www.rfc-editor.org/rfc/rfc3394", note: "Section 2.2 gives wrap and unwrap, section 2.2.3.1 the default check value A6A6A6A6A6A6A6A6, and section 4.1 the test vector the toy is checked against." },
  { title: "NIST SP 800-38A: Block Cipher Modes of Operation", href: "https://csrc.nist.gov/pubs/sp/800/38/a/final", note: "Section 6.5 defines counter mode and says the counters must be distinct for every block under one key. Appendix F.5.1 holds the CTR-AES128 test vector used in the checks." },
  { title: "Apple: FairPlay Streaming", href: "https://developer.apple.com/streaming/fps/", note: "Apple's overview: a technology for HTTP Live Streaming that lets content providers encrypt content, exchange keys securely and protect playback on Apple platforms. It does not publish how keys are protected." },
  { title: "Google: Widevine DRM overview", href: "https://developers.google.com/widevine/drm/overview", note: "Describes a license service that the device never talks to directly. The device-side parts are tied to device integration, and the page says little about their inside." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a service locks a film once, hands out a different license to each viewer, and why the lock can never be perfect.",
    minutes: 12,
    learned: [
      "The service encrypts the film once with a content key and labels the file with a key ID, which is not secret.",
      "The viewer's own device must decrypt the film, so the key has to reach a machine that the viewer controls.",
      "A license is the content key locked for one device, with rules. The CDM inside the device opens it and keeps the key away from the player.",
      "That makes DRM a matter of cost, not secrecy: it raises the work of copying a film, and does not make it impossible.",
    ],
    review: [
      { id: "why-hard", question: "Why is protecting a film harder than protecting a message sent to a friend?", options: ["Films are larger than messages", "The person who must decrypt is the viewer, and the viewer is also the one being guarded against", "Video cannot be encrypted with AES", "Films are always sent in clear"], answer: 1, why: "A message is guarded against a stranger. A film is guarded against the person who has to be able to watch it, so the key has to be used on a machine they control." },
      { id: "keyid-secret", question: "The key ID 7c745cac… is written in the film file for everyone to read. Does that give the film away?", options: ["Yes, the key ID is the key", "No, it is only a label that says which key to ask for", "Yes, but only on phones", "No, because it is encrypted"], answer: 1, why: "The key ID names the key. It opens nothing. The content key itself is the secret, and it never appears in the file." },
      { id: "encrypt-once", question: "Why does the service encrypt the film once, and make only the license different for each viewer?", options: ["It is the only way AES works", "One locked file can be served from a cheap CDN to everybody, and the small license is what is decided per person", "Licenses are larger than films", "Viewers prefer it"], answer: 1, why: "Locking a film for each viewer would mean storing a different copy per viewer. A license is 32 bytes in this lesson's toy, and the server decides each time whether to issue one." },
      { id: "cdm-job", question: "What is the CDM for?", options: ["It downloads the film", "It holds the device's secret key, unwraps the license and decrypts, so the player app never sees the content key", "It chooses the video quality", "It stores the viewer's password"], answer: 1, why: "The CDM is the place where the key is used. Keeping the key there, away from the player app, is the first line of defence." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one request through the loop, say where each refusal happens, and explain what robustness adds.",
    minutes: 13,
    learned: [
      "The loop: the player reads the key ID, asks the license server, the server checks entitlement and wraps the key for that device, the CDM unwraps it, checks the rules and decrypts.",
      "Wrapping a key with a device key means a license copied to another device fails the unwrap check.",
      "Rules such as the last day travel inside the wrapped data, so editing them breaks the check, and the CDM, not the player, enforces them.",
      "Hardware that the normal operating system cannot read makes the device key harder to reach. The analog hole stays: the screen can be filmed.",
    ],
    review: [
      { id: "where-refuse", question: "Mallory has the film and the key ID but has not paid. Where does the loop stop?", options: ["In the player, before it asks", "At the license server, which refuses to issue a license", "In the CDM, after the license arrives", "It does not stop"], answer: 1, why: "The server checks entitlement first. Mallory never receives a license, so there is nothing for any CDM to unwrap." },
      { id: "copied-license", question: "Alice's license is copied to Bob's TV, which has its own device key. What happens?", options: ["The film plays, because the license is real", "The CDM on the TV fails the unwrap check, because the license was locked for alice-phone", "The server notices and bills Alice again", "The film plays at lower quality"], answer: 1, why: "A wrapped key opens only with the key it was wrapped with. The 8-byte check value does not come out right with Bob's key, so the CDM refuses." },
      { id: "rule-inside", question: "Why is the last day placed inside the wrapped data and not next to it?", options: ["To make the license shorter", "So that changing it breaks the check, and a copy of the license cannot be given a later day", "Because AES cannot wrap less than 24 bytes", "The day is secret"], answer: 1, why: "Data next to the license can be edited by anyone who holds the license. Data inside the wrap is covered by the same check as the key. (AES key wrap needs at least 16 bytes, so 24 is a choice, not a limit.)" },
      { id: "analog", question: "A viewer films their own screen while the film plays. What is the name for what DRM cannot stop?", options: ["The analog hole", "A replay attack", "A key collision", "Key wrapping"], answer: 0, why: "Pictures and sound must leave the device as light and sound for anyone to watch them, and those can be recorded. The copy is worse than the original, but no key was needed." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the toy loop yourself: the entitlement check, the counter mode pieces, the license payload and the CDM's rule.",
    minutes: 12,
    learned: [
      "Counter mode builds a stream from a counter block (8-byte IV, then an 8-byte counter) and XORs it with the data. Encrypting and decrypting are the same call.",
      "The license payload is the content key and the last day, 24 bytes, wrapped to 32.",
      "The server checks payment first, then the device. The CDM checks the unwrap, then the day.",
      "Never use the same IV twice under one key: the two locked frames XOR to the same value as the two clear frames.",
    ],
    review: [
      { id: "same-call", question: "Counter mode uses one function to lock and to unlock. Why?", options: ["XOR with the same stream twice gives the original back", "AES decrypts itself", "The key is reversed the second time", "The IV is used up"], answer: 0, why: "(data XOR stream) XOR stream is data again. The stream only depends on the key and the counter blocks, not on the data." },
      { id: "iv-reuse", question: "Two different frames are locked with the same key and the same IV. What can anyone with both locked frames work out?", options: ["Nothing", "The two locked frames XORed together equal the two clear frames XORed together, so they learn how the frames differ", "The key", "The key ID"], answer: 1, why: "Both frames were XORed with the same stream, which cancels out when the two results are XORed. In the toy the result is 00 everywhere except one byte, the difference between frame 1 and frame 2." },
      { id: "wrong-key", question: "A player tries a content key that is one hex digit wrong. What does counter mode do?", options: ["Raises an error", "Silently produces noise", "Produces a slightly blurred film", "Asks the license server again"], answer: 1, why: "Counter mode has no check. Every key gives some output, and a wrong key gives unrelated bytes. Only the key wrap check in the license catches a wrong device key." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say what real services use instead of this toy, what each defence adds, and what DRM can and cannot promise.",
    minutes: 13,
    learned: [
      "Real services use a DRM system (Widevine, PlayReady, FairPlay) through the browser's Encrypted Media Extensions API or the platform's own player. They do not write their own CDM or license format.",
      "The film's encryption can be shared between systems. The license format and the CDM are each system's own.",
      "Each defence raises cost: a device key per device, a key kept in a CDM, hardware that guards it, short rentals, watermarks to trace a leak.",
      "Whoever holds the device key can do what the CDM does, and a camera needs no key. Plan for leaks.",
    ],
    review: [
      { id: "own-drm", question: "Your team wants to protect a film. Which is the better plan?", options: ["Write your own CDM so that nobody knows how it works", "Use an established DRM system and its license service, and put your effort into entitlement and policy", "Hide the content key in the JavaScript", "Encrypt the film with a password the viewer types"], answer: 1, why: "A homemade CDM has no hardware behind it and no review, and hiding a key in code only delays the first person who looks. What you control is who is entitled and what the rules are." },
      { id: "device-key-leak", question: "In the toy, someone obtains alice-phone's device key. What can they do?", options: ["Nothing without the server", "Unwrap any license that was made for alice-phone, and read the content key", "Open licenses made for Bob's TV", "Change the film on the CDN"], answer: 1, why: "The device key is the whole secret for that device's licenses. It does not open other devices' licenses. This is why a service wants to be able to stop issuing licenses to a device that is known to be broken." },
      { id: "eme", question: "What does the W3C Encrypted Media Extensions standard define?", options: ["A DRM system with its own encryption", "A browser API that lets a page talk to a DRM system, and a baseline system called Clear Key", "The format of Widevine licenses", "A way to bypass a CDM"], answer: 1, why: "Its abstract says it does not define a content protection or DRM system. It defines how a page discovers a key system and passes licenses to it." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["drm-loop"],
  exercises: ["is-entitled", "xor-stream", "counter-block", "pack-payload", "can-play", "license-decision"],
  levels,
  glossary,
  references,
}
