import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  eme: { term: "EME (Encrypted Media Extensions)", definition: "The browser API a web page uses to play encrypted video. The page asks for a DRM system, passes messages between it and a license server, and the browser decrypts inside the system. The page never gets the content key." },
  mse: { term: "MSE (Media Source Extensions)", definition: "The browser API that lets a page build a video from pieces it fetches itself. The page creates a source buffer and appends segments to it, and the video element plays what the buffer holds." },
  cdm: { term: "CDM (Content Decryption Module)", definition: "The part of the browser or device that implements one DRM system. It makes license requests, holds the keys and decrypts the video. The page talks to it only through EME." },
  keysystem: { term: "Key system", definition: "A DRM system as the page names it, in a reverse-domain string: org.w3.clearkey for Clear Key, com.widevine.alpha for Widevine, com.microsoft.playready for PlayReady." },
  clearkey: { term: "Clear Key", definition: "The W3C key system every browser must support. Its license is the plain key in a JSON Web Key Set, so it gives no protection. It is for tests, demos and low-value content." },
  promise: { term: "Promise", definition: "A value that arrives later. EME calls return promises, and in a function marked async the word await waits for one to finish. A promise can also be rejected, which is an error such as InvalidStateError." },
  json: { term: "JSON", definition: "Text for structured values: lists in square brackets, named values in curly braces, such as {\"kids\":[\"a\"],\"type\":\"temporary\"}." },
  base64url: { term: "base64url", definition: "A way to write bytes as text using 64 safe characters, A to Z, a to z, 0 to 9, - and _. Three bytes become four characters. EME writes it without the = padding that plain base64 adds at the end." },
  jwk: { term: "JWK Set", definition: "A JSON Web Key Set (RFC 7517): a JSON object whose \"keys\" list holds keys. For Clear Key each is {\"kty\":\"oct\",\"k\":...,\"kid\":...}: a plain byte string key, its value and its key ID, both in base64url." },
  initdata: { term: "Initialization data", definition: "The bytes the media carries to say which key it needs, such as the pssh boxes of an MP4 file, or a list of key IDs. The page passes them to generateRequest without reading them." },
  session: { term: "MediaKeySession", definition: "One conversation with the CDM about one license: it makes the request, takes the response and lists the key statuses. It is temporary, or persistent-license when the license is kept for offline use." },
  keystatus: { term: "Key status", definition: "What the CDM says about one key in a session, such as usable, expired or output-restricted. The page reads them in session.keyStatuses and is told by the keystatuseschange event." },
  secure: { term: "Secure context", definition: "A page loaded over https (or from localhost). Browsers offer EME only to such pages." },
  robustness: { term: "Robustness", definition: "A string in a configuration that names how well a DRM system must protect the content. The values belong to each DRM system. Clear Key accepts only the empty string." },
  kid: { term: "Key ID", definition: "A 16-byte label for a content key. It is public and travels in the file; the key arrives in a license." },
}

const references: Reference[] = [
  { title: "W3C: Encrypted Media Extensions (Working Draft, 26 November 2026)", href: "https://www.w3.org/TR/encrypted-media-2/", note: "Every call, event and enum in the lesson, and section 9.1 (Clear Key request, license, base64url). Section numbers are quoted in the code checks. The latest Recommendation is the 18 September 2017 edition of the same document." },
  { title: "W3C: \"keyids\" Initialization Data Format (Group Note, 4 June 2026)", href: "https://www.w3.org/TR/eme-initdata-keyids/", note: "The {\"kids\":[...]} initialization data the page can pass to generateRequest without any media." },
  { title: "RFC 7517: JSON Web Key (JWK), with RFC 7518 sections 6.1 and 6.4", href: "https://www.rfc-editor.org/rfc/rfc7517.txt", note: "RFC 7517 section 4.1 (kty), 4.5 (kid) and 5 (the \"keys\" list of a JWK Set). RFC 7518 (https://www.rfc-editor.org/rfc/rfc7518.txt) section 6.1 gives the kty value \"oct\" and 6.4 the \"k\" parameter of a symmetric key." },
  { title: "Shaka Player: DRM configuration tutorial", href: "https://shaka-project.github.io/shaka-player/docs/api/tutorial-drm-config.html", note: "How a real player maps key system names such as com.widevine.alpha and com.microsoft.playready to license servers (drm.servers), and its clearKeys option." },
  { title: "RFC 4648: The Base16, Base32, and Base64 Data Encodings", href: "https://www.rfc-editor.org/rfc/rfc4648.txt", note: "Section 5 (the URL-safe alphabet) and section 10 (test vectors, used here without the = padding as RFC 7515 appendix C describes)." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a web page does, and what it cannot do, when it plays an encrypted video.",
    minutes: 12,
    learned: [
      "The page fetches the locked segments and hands them to the video element. It never decrypts anything itself.",
      "EME lets the page talk to the DRM system in the browser: it passes along a request and then a license, and the DRM system keeps the key.",
      "For Widevine and PlayReady the page only carries bytes it cannot read. The page code is the same for every DRM system except the key system name.",
      "Clear Key is the exception: its license is the plain key in JSON, so it protects nothing.",
    ],
    review: [
      {
        id: "q1",
        question: "What does the page do with the message the browser gives it after generateRequest?",
        options: ["Reads the key out of it", "Sends it to the license server and passes the answer back, without needing to understand it", "Decrypts the video with it", "Throws it away"],
        answer: 1,
        why: "The page is a courier. The message is a request for the CDM's license server, and the answer goes back to the CDM through session.update(). With real DRM systems the page cannot read either one.",
      },
      {
        id: "q2",
        question: "Why does Clear Key protect nothing?",
        options: ["Its AES key is too short", "The license is the plain key in JSON, so the page, the network and anyone with the developer tools can read it", "It does not encrypt the video", "It is only for audio"],
        answer: 1,
        why: "The video is really encrypted, but the key travels in the open in the license, through the page's own JavaScript. Anyone who can see the page can read it.",
      },
      {
        id: "q3",
        question: "Which API lets the page give the video element segments it fetched, and which lets it get keys?",
        options: ["EME for segments, MSE for keys", "MSE for segments, EME for keys", "Both are the same API", "Neither: the video element fetches everything itself"],
        answer: 1,
        why: "Media Source Extensions (MSE) is the page feeding segments to the video. Encrypted Media Extensions (EME) is the page connecting the video to a DRM system.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow each EME call and event in order, say what it carries, and say which call orders are refused.",
    minutes: 14,
    learned: [
      "requestMediaKeySystemAccess takes a key system name and a list of configurations and resolves with the first one the system supports.",
      "createMediaKeys, setMediaKeys, then the video's encrypted event, createSession, generateRequest, the message event, the server round trip, session.update and keystatuseschange, in that order.",
      "initData is the pssh boxes of the media (initDataType \"cenc\") or a list of key IDs (\"keyids\"). The page passes it on unread.",
      "A session accepts generateRequest once. update, close and remove need it first, and nothing but close works on a closed session.",
    ],
    review: [
      {
        id: "q1",
        question: "Which order of calls is right?",
        options: [
          "createSession, requestMediaKeySystemAccess, createMediaKeys, generateRequest",
          "requestMediaKeySystemAccess, createMediaKeys, createSession, generateRequest",
          "createMediaKeys, requestMediaKeySystemAccess, generateRequest, createSession",
          "generateRequest, createSession, update, createMediaKeys",
        ],
        answer: 1,
        why: "Each call needs the object the one before returns: the access object makes the MediaKeys, MediaKeys makes a session, and the session sends the request.",
      },
      {
        id: "q2",
        question: "The page calls session.generateRequest twice on the same session. What happens to the second call?",
        options: ["It sends a second request", "It is rejected with InvalidStateError", "It replaces the first", "It closes the session"],
        answer: 1,
        why: "Section 6.2 of the spec: if the session is already initialized, generateRequest rejects with InvalidStateError. Asking again needs a new session. A Chromium run here did the same.",
      },
      {
        id: "q3",
        question: "keyStatuses shows a key as output-restricted. What does that mean?",
        options: ["The CDM does not have the key", "The CDM has the key, but an output restriction on it cannot be met right now", "The license has expired", "The key is not 16 bytes"],
        answer: 1,
        why: "Section 6.3: output-restricted means there are output restrictions associated with the key that cannot currently be met. An expired license is a different status, expired.",
      },
      {
        id: "q4",
        question: "The encrypted event gives initDataType \"keyids\". What is in initData?",
        options: ["A pssh box", "The content key", "JSON with a list of key IDs in base64url", "The first segment of the video"],
        answer: 2,
        why: "The keyids format is {\"kids\":[...]} with each key ID in base64url. A \"cenc\" initData is instead the pssh boxes of the MP4 file.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the Clear Key request and license, and the checks that refuse bad ones, in five languages.",
    minutes: 15,
    learned: [
      "A key ID or key in JSON is base64url without padding. Hex, padded text or a wrong length is refused.",
      "The request is {\"kids\":[...],\"type\":...}. The license is {\"keys\":[{\"kty\":\"oct\",\"k\":...,\"kid\":...}],\"type\":...}.",
      "A server checks in order: JSON, shape, type, key ID encoding, then whether it knows each key, and answers all or nothing.",
      "The page's code is a short chain of awaited calls and three events, and the same code works for every key system.",
    ],
    review: [
      {
        id: "q1",
        question: "Which of these is a valid Clear Key key ID for the 16 bytes 7c745cac571cf7d74128e25c83c9a84e?",
        options: ["7c745cac571cf7d74128e25c83c9a84e", "fHRcrFcc99dBKOJcg8moTg==", "fHRcrFcc99dBKOJcg8moTg", "fHRcrFcc99dBKOJcg8moTg\\n"],
        answer: 2,
        why: "base64url, 22 characters, no padding. The hex form is 32 characters that decode to 24 bytes, the padded form has =, and the last has a newline.",
      },
      {
        id: "q2",
        question: "A request asks for two key IDs and the server knows one. What should the license server do?",
        options: ["Send a license for the one it knows", "Refuse the whole request", "Send an empty license", "Send the key for a different film"],
        answer: 1,
        why: "A partial license only moves the failure to playback, where it is harder to find. The toy server answers all or nothing, as the exercise does.",
      },
      {
        id: "q3",
        question: "The license reaching session.update() has a key of 15 bytes. What does Chromium do?",
        options: ["Pads it to 16 bytes", "Rejects update() with a TypeError", "Uses it for AES-128 anyway", "Plays the video with no key"],
        answer: 1,
        why: "The spec says an invalid response, such as a key of the wrong length, rejects update() with a TypeError, and Chromium 148 did (\"Invalid key length\").",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use EME in a real player, say what changes for Widevine and PlayReady, and answer interview questions.",
    minutes: 12,
    learned: [
      "Real players such as Shaka Player make this call sequence and add retries, key system choice and license server headers.",
      "For Widevine and PlayReady the page code is the same; the key system name, the configurations and the opaque message change.",
      "Persistent-license sessions keep a license for offline use. They need persistentState \"required\", remove() sends a license-release message, and Clear Key may not support them.",
      "Granting access does not prove the video will decode, and a license that never arrives leaves playback waiting.",
    ],
    review: [
      {
        id: "q1",
        question: "A site wants one page to work with Widevine and PlayReady. What does the page change between them?",
        options: ["Every EME call", "The key system name, the configurations, and the license server it forwards to", "The video segments", "Nothing at all"],
        answer: 1,
        why: "The calls are the same. The key system name selects the CDM, the configurations name what it supports, and the message goes to a license server that speaks that system's format.",
      },
      {
        id: "q2",
        question: "requestMediaKeySystemAccess resolves for H.264 on Clear Key in a Chromium that cannot decode H.264. Why is that not a contradiction?",
        options: ["It is a bug in the spec", "Access to a key system and decoding are separate questions: check MediaSource.isTypeSupported or decodingInfo too", "Clear Key decodes H.264 itself", "The promise should have rejected"],
        answer: 1,
        why: "Chromium 148 resolved that request in a test run here. A granted configuration says the key system can handle it, not that the browser can decode the video.",
      },
      {
        id: "q3",
        question: "Why must a persistent-license session be created from an access object with persistentState required?",
        options: ["It uses more memory", "The spec says such a session can only be made when the granted configuration has persistentState required", "It needs a longer key", "It is faster"],
        answer: 1,
        why: "Section 5 (MediaKeySessionType): sessions of this type can only be created if the configuration has a persistentState value of required.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["clearkey-license"],
  exercises: ["to-base64url", "request-body", "read-kids", "build-license", "pick-config", "session-calls"],
  levels,
  glossary,
  references,
}
