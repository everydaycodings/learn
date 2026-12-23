import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  licenseserver: { term: "License server", definition: "The service that answers a player's license request. A DRM vendor often runs the cryptography, but the service decides who may have a license and under which rules." },
  entitlement: { term: "Entitlement", definition: "The service's record of what a person may watch: a purchase, a rental, a subscription, perhaps limited to a region. It lives in the service's own database, not in the player." },
  token: { term: "Entitlement token", definition: "A short piece of text that the service's own backend hands to a signed-in player to carry to the license server. It names the viewer, the film, the device and the second it stops working, and ends in a tag that proves the service made it." },
  claims: { term: "Claims", definition: "The facts written inside a token: who, which film, which device, when it ends, and a token ID. In this lesson they are five values joined with bars." },
  hmac: { term: "HMAC", definition: "A tag worked out from a message and a secret key. Anyone with the secret can recompute it and compare. Anyone without it cannot make a tag that matches a changed message. Here it is HMAC-SHA-256, 32 bytes, written as 64 hex characters." },
  constanttime: { term: "Constant-time comparison", definition: "Comparing two values in a way that takes the same time wherever they first differ, so the time taken does not tell an attacker how many leading characters were right." },
  rental: { term: "Rental window", definition: "The time a rental can be played. A common design has two clocks: some days to press play, counted from renting, then some hours, counted from the first play. The numbers are the service's choice." },
  policy: { term: "Policy", definition: "The rules inside a license: how long it lasts, how long playback may go on after it starts, whether it may be saved for offline use, which keys it holds. The CDM enforces them." },
  heartbeat: { term: "Heartbeat", definition: "A small request a playing device sends every so often so the server knows the stream is alive. It is also the moment a license can be renewed or refused." },
  offline: { term: "Offline (persistent) license", definition: "A license the device may store, so a film can be watched with no network. Its rules are checked by the CDM alone, until it ends or is renewed." },
  level: { term: "Security level (L1, L3)", definition: "How well a device protects keys and pictures. In Widevine, L1 does key handling and decoding inside hardware-backed secure code, L3 does it in ordinary software. The next lesson covers this." },
  rotation: { term: "Key rotation", definition: "Changing the content key as a live stream goes on, for example every 10 minutes, each key with its own key ID. The player must ask for each new key before its period starts." },
  kms: { term: "Key management service", definition: "A system built to store and hand out secret keys under rules, with audit records, so that application servers never hold the keys in their own files." },
}

const references: Reference[] = [
  { title: "Microsoft Learn: Media Services v3 with Widevine license template overview", href: "https://learn.microsoft.com/azure/media-services/latest/drm-widevine-license-template-concept", note: "Lists the Widevine policy fields this lesson compares its toy to: can_play, can_persist, can_renew, license_duration_seconds, playback_duration_seconds, the renewal fields, content key specs with security level and HDCP, and allowed_track_types SD_ONLY or SD_HD. It also says the rental duration field is counted differently in other documents, so the toy does not use it." },
  { title: "Apple Support: Rent movies from the Apple TV app", href: "https://support.apple.com/HT201611", note: "A real service's rental rule: 30 days to start watching, then 48 hours once started; rentals can be downloaded on some devices and only streamed on others." },
  { title: "JW Player: Studio DRM Token API v2", href: "https://docs.jwplayer.com/jwplayer/docs/studio-drm-token-api-v2", note: "A vendor's signed token, made by the customer's backend: it expires after about 30 seconds, each license request needs a new one, and the policy (content ID match, rental and license durations) travels with it. The page does not document the signing algorithm." },
  { title: "RFC 4231: Identifiers and Test Vectors for HMAC-SHA-224, HMAC-SHA-256, HMAC-SHA-384, and HMAC-SHA-512", href: "https://www.rfc-editor.org/rfc/rfc4231", note: "Test cases 1 and 2 for HMAC-SHA-256 are used in the lesson's checks." },
  { title: "OWASP Logging Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html", note: "Lists data that should usually not be written to logs directly, including access tokens, session identifiers, encryption keys and other primary secrets." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what the license server decides for a service, and why the player's own word is not enough.",
    minutes: 12,
    learned: [
      "A DRM vendor can run the cryptography of a license, but the service decides who may have one, and for how long.",
      "The player proves who it is with a short-lived token from the service's own backend, signed so that it cannot be changed.",
      "The server runs a fixed list of checks in order and stops at the first one that fails: token, device, film, rental, free stream.",
      "What the license says (its policy) is chosen by the server, per request, and the CDM obeys it.",
    ],
    review: [
      { id: "q1", question: "Why does the license server ask for a token and not just believe the player's request?", options: ["The request is software on the viewer's own device, so it can say anything. Only the service's backend knows whether she paid, and the token is how it tells the license server.", "Tokens make the film download faster.", "The CDM cannot read a request without a token."], answer: 0, why: "Everything the player sends comes from a machine the viewer controls. A token signed with a secret that only the service holds is the one claim the viewer cannot make up." },
      { id: "q2", question: "Alice's software-only laptop asks the toy server for the standard-definition key and the high-definition key. What does it get?", options: ["A license with both keys.", "A license with only the standard-definition key, and no error.", "No license at all."], answer: 1, why: "In the toy, the hd key goes only to devices with hardware-backed decoding (L1). A software device still passes every check, so it gets a license with the keys it may have." },
      { id: "q3", question: "Which of these questions does the service answer itself, even when a vendor runs the license cryptography?", options: ["How to wrap a key for one device.", "May this person watch this film now, on this device, and under what rules?", "How AES encrypts a block."], answer: 1, why: "Wrapping keys and the formats are the vendor's. Who may watch, for how long and on how many screens depends on the service's purchases, rentals and rules." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a request through the token, rental, stream and key checks, and say where each exact second falls.",
    minutes: 13,
    learned: [
      "A token is its claims plus an HMAC tag. Change one claim and the tag no longer matches. A token is good until its end second, and not at it.",
      "A rental has two clocks: 30 days to press play, then 48 hours from the first play. Real services choose their own numbers.",
      "A stream counts while its heartbeat is recent. A silent device frees its slot after a timeout, and a renewal never counts as a new stream.",
      "Giving HD its own key lets the server withhold it from weaker devices. A live stream gets a new key for every period.",
    ],
    review: [
      { id: "q1", question: "A token ends at second 1798000300. The request arrives at second 1798000300. What happens?", options: ["It is accepted: the token ends after this second.", "It is refused: at its end second a token is already over.", "It depends on the device."], answer: 1, why: "The toy compares now < exp. The token is good for the seconds before exp, so a request in second exp is refused." },
      { id: "q2", question: "Alice rented the film 40 days ago and pressed play an hour ago. Is her rental open?", options: ["No, 30 days have passed since she rented it.", "Yes, once the film has started only the 48 hours from the first play count.", "Yes, but only for one more hour."], answer: 1, why: "The 30 days are the time to start. After the first play they no longer matter, and 48 hours minus one hour are left." },
      { id: "q3", question: "Four of Alice's screens have streamed. The phone's last heartbeat was 120 seconds ago, the others are recent, and the limit is 4. Her pc asks. What happens?", options: ["Refused: four screens have streamed.", "A license is issued: the phone's heartbeat is too old to count, so a slot is free.", "Refused until the phone logs out."], answer: 1, why: "A stream counts while its heartbeat is less than 120 seconds old. At exactly 120 seconds the phone stops counting, so only three others are active." },
      { id: "q4", question: "Why does a service give high definition its own key?", options: ["So the file is smaller.", "So the server can put it in licenses for devices that protect keys well, and leave it out for the rest, without refusing the whole request.", "Because AES needs a different key for each resolution."], answer: 1, why: "A license holds a list of keys. One key for the whole film would be all or nothing. Separate keys let the policy differ per track." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the decision function in your own language: check the token, the rental, the streams, and print the policy.",
    minutes: 13,
    learned: [
      "The token check compares tags in constant time, then reads the expiry. Every comparison of a time uses a strict less-than, and the boundary seconds are tested.",
      "The rental, stream and key rules are small functions. The decision runs the checks in a fixed order and changes the server's state only when it says yes.",
      "A refused request must not use up a stream slot or start the rental clock.",
    ],
    review: [
      { id: "q1", question: "Why does a refused request change nothing on the server?", options: ["To save memory.", "Otherwise anyone could fill a user's stream slots, or start her 48 hours, with requests that were refused anyway.", "Because refusals are not logged."], answer: 1, why: "Recording a stream or a first play is a side effect of success. If failed requests had it, an attacker could use up slots or burn a rental window without ever getting a license." },
      { id: "q2", question: "Dan rented 10 days ago, never pressed play, and asks for an offline license. What does the toy give him?", options: ["A license of 6 hours.", "A license of 20 days that lets the player run 48 hours from its first play.", "A license of 48 hours counted from now."], answer: 1, why: "The server cannot see when he will press play offline. The license lives until the 30-day start window ends (20 days left), and the CDM counts the 48 hours from the first play." },
      { id: "q3", question: "Why compare the two tags with a constant-time function and not ==?", options: ["A plain comparison can stop at the first different character, and the time it takes can tell an attacker how much of a forged tag is right.", "== does not work on text.", "Constant-time comparison makes the tag longer."], answer: 0, why: "The timing attack lesson shows how the time taken can leak how many leading bytes matched. A constant-time comparison does not." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Describe how a real service does this, and say plainly what revoking an entitlement can and cannot take back.",
    minutes: 12,
    learned: [
      "Real services send a signed, short-lived entitlement message and a policy to the vendor's license service, and the vendor's fields line up with the toy's.",
      "Revoking an entitlement stops new licenses. Licenses already issued keep working until they end, so license length is a trade-off between control and load.",
      "Keys live in a key management service, are never logged, and the license endpoint is rate limited.",
    ],
    review: [
      { id: "q1", question: "A rental is cancelled in minute 61 of the film. Alice's player holds a 15-minute license. How long can she keep watching?", options: ["Nothing: the film stops at once.", "Until her current license ends, 14 more minutes in this toy, because the server cannot take a license back.", "Until the film ends."], answer: 1, why: "The license that was issued is a promise the CDM keeps until its end. At the next renewal the server refuses. The toy's lab shows 14 minutes for a 15-minute license at minute 61." },
      { id: "q2", question: "Which change gets a cancelled rental cut off sooner, and what does it cost?", options: ["Longer licenses: fewer requests.", "Shorter licenses: the cut-off comes sooner, and the player asks for more licenses.", "A longer token: it is easier to check."], answer: 1, why: "A 5-minute license means at most 5 minutes of tail but 24 license requests for a 2-hour film. A 6-hour license is one request and a tail up to the end of the film." },
      { id: "q3", question: "Where should the content keys be stored, and what should the logs of the license server contain about them?", options: ["In the server's config file, and logged in full for debugging.", "In a key management service, and never in the logs. Log key IDs, not keys or tokens.", "In the database next to the users, and logged hashed."], answer: 1, why: "Logs are copied, searched and kept for years. OWASP lists encryption keys and access tokens among the data not to log directly. A key ID is only a label." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["license-decision"],
  exercises: ["token-live", "rental-open", "streams-in-use", "license-seconds", "allowed-keys", "key-period"],
  levels,
  glossary,
  references,
}
