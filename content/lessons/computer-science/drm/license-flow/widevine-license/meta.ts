import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cdm: { term: "CDM", definition: "Content decryption module: the part of the device that receives the license, keeps the content key to itself and decrypts the film. The page asks it to decrypt and never sees the key." },
  keyid: { term: "key ID", definition: "A 16-byte label stored in the film file that says which content key it needs. It is not secret." },
  license: { term: "license", definition: "The server's answer: the content key, sealed so that only one device can open it, and the rules (here, the last day the film may play)." },
  nonce: { term: "nonce", definition: "A number used once: 16 bytes the device makes up fresh for each request, so that the server can tell a new request from a copy of an old one." },
  publickey: { term: "public key and private key", definition: "A matched pair. The private key stays on its owner and makes signatures. The public key can be shown to anyone and checks them." },
  signature: { term: "signature", definition: "64 bytes made from a message and a private key. Anyone with the matching public key can check that the message was signed by that key and has not changed since." },
  certificate: { term: "device certificate", definition: "A small file that says: this device ID owns these public keys. A trusted party, here the vendor, signs it, so a server that knows only the vendor's public key can check it." },
  vendor: { term: "vendor", definition: "The company that makes the CDM and signs the certificates of its devices. In this lesson the toy vendor; for Widevine, Google." },
  proxy: { term: "license proxy", definition: "The site's own backend. It checks that the viewer is signed in, adds the site's rules, and forwards the CDM's request to the license server without reading it." },
  revocation: { term: "revocation", definition: "A list of device IDs the server refuses even though their certificates are genuine, because the device is known to be broken or leaked." },
  provisioning: { term: "provisioning", definition: "Giving a device its certificate and keys in the first place. EME also calls it individualization." },
  servercert: { term: "server certificate", definition: "A certificate of the license server that the page can give to the CDM (EME's setServerCertificate), so that the CDM can encrypt parts of its request to the server." },
  sealed: { term: "sealed", definition: "Encrypted and protected against change in one step, here with AES-GCM: it opens only with the right key, and any changed byte makes it fail." },
  agreement: { term: "key agreement", definition: "Two sides each use their own private key and the other's public key and arrive at the same secret number, which nobody watching can work out. Here X25519 does it." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a license request and response carry, and why the page can pass them along without being able to read them.",
    minutes: 12,
    learned: [
      "The request is bytes the CDM writes: which key, who is asking, a fresh nonce, a signature",
      "The response seals the content key for one device, so the page only carries it",
      "The key appears only inside the CDM, never in the page",
    ],
    review: [
      {
        id: "idea-1",
        question: "The page carries Alice's license request and response between the CDM and the server. What can the page learn about the content key?",
        options: ["Nothing: the key is sealed inside the response, and only the CDM can open it", "The key, but only if the page uses HTTPS", "The key, because the page has to read the response to pass it on"],
        answer: 0,
        why: "Passing bytes along does not need reading them. HTTPS protects the bytes from people on the network, but the page is the one party at each end of HTTPS, so only the sealing keeps the key from it.",
      },
      {
        id: "idea-2",
        question: "Why does the request carry a nonce?",
        options: ["It encrypts the request", "It names the film", "It is fresh for each request, so a copy of an old request or response can be told from a new one"],
        answer: 2,
        why: "The nonce is not secret and encrypts nothing. The key ID names the film. The nonce is only new each time, which is what makes copies detectable.",
      },
      {
        id: "idea-3",
        question: "Bob's TV is handed a copy of the response made for Alice's phone. Can it open the license?",
        options: ["Yes, they asked for the same film", "No, the key is sealed for one device's own key, and Bob's TV does not have it", "Yes, if it is on the same Wi-Fi"],
        answer: 1,
        why: "The server worked out a secret from Alice's phone's public key. Only the phone's private key gives the same secret back. The film is the same, the seal is not.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow every field and every check, in the server and in the CDM, and say what each one stops.",
    minutes: 13,
    learned: [
      "A certificate signed by the vendor, plus a signature on the request, tie the request to a trusted device",
      "The server's checks run in an order, and a nonce is remembered only after the others pass",
      "The response is signed because anyone can seal something to a public key",
      "Provisioning gives a device its certificate; a server certificate hides the device's identity from the network",
    ],
    review: [
      {
        id: "how-1",
        question: "A request has a genuine certificate for the revoked device oldlap01, and a good signature. What does the server do?",
        options: ["Accepts it, because the signature holds", "Refuses it as revoked", "Refuses it as a replay"],
        answer: 1,
        why: "A genuine certificate and a good signature only prove who is asking. The revocation list says that this device is no longer trusted, so the answer is 'device revoked'.",
      },
      {
        id: "how-2",
        question: "The response is sealed with AES-GCM for Alice's phone, and the server also signs it. Why both?",
        options: ["The seal keeps the key secret, the signature shows the server made it, because anyone can seal something to a public key", "The signature makes the seal stronger", "Only one of them is needed, the other is a backup"],
        answer: 0,
        why: "Sealing uses the phone's public key, which anyone knows. A forger can make a response that opens perfectly. Only the signature, checked with the server's key built into the CDM, shows who made it.",
      },
      {
        id: "how-3",
        question: "Why does the server record a nonce only after the certificate and signature checks pass?",
        options: ["To save memory on good requests", "So that strangers cannot fill the list with nonces, and so a bad request does not make a real device's later request look like a replay", "The order does not matter"],
        answer: 1,
        why: "If any unsigned request could add a nonce, an attacker could send nonces they expect real devices to use, or just fill the list. Only requests that already proved who sent them may use one up.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the request, the server's checks and the CDM's checks yourself, and run the whole exchange in five languages.",
    minutes: 14,
    learned: [
      "Cut a request into its fields and write the policy day as four bytes",
      "Run the server's checks and the CDM's checks in the right order",
      "Remember a nonce only for accepted requests",
      "One listing runs the exchange and refuses a replay, a rogue device, a revoked device and a changed response",
    ],
    review: [
      {
        id: "build-1",
        question: "A request arrives with a good certificate chain, a good signature and a nonce the server has seen. What is printed?",
        options: ["refused, nonce already used", "refused, bad request signature", "The request is accepted, because the signature is good"],
        answer: 0,
        why: "The nonce check is the last of the five. This request passes the first four and is stopped there, as a copy of one already answered.",
      },
      {
        id: "build-2",
        question: "On day 7 the license's last day is 7. Does the CDM play?",
        options: ["No, the day has been reached", "Yes, the last day itself still plays", "Only if the nonce matches"],
        answer: 1,
        why: "The CDM refuses when today is greater than the last day. Day 7 is not greater than 7, so it plays, and day 8 is refused.",
      },
      {
        id: "build-3",
        question: "Where does the toy's CDM keep the content key?",
        options: ["In the page, so it can decrypt", "Only inside the function that opens the license; in a real CDM, inside protected code the page cannot read", "In the license server"],
        answer: 1,
        why: "In the toy that is only a promise, because a listing has nowhere to hide. In a real device the CDM runs in code the page and the app cannot read.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Say which parts of a real license exchange are public and which are not, and find the check that stops each attack.",
    minutes: 14,
    learned: [
      "The license proxy pattern, and what Google's public documentation says about it",
      "Each attack is stopped by one particular check, and switching that one off opens one particular door",
      "What is not public about Widevine's protocol, and why that does not stop you understanding the design",
    ],
    review: [
      {
        id: "expert-1",
        question: "Which check stops a copy of Alice's earlier response being played back in her next session?",
        options: ["The CDM's check that the response carries the nonce it just sent", "The server's revocation list", "The vendor's signature on the certificate"],
        answer: 0,
        why: "The old response is genuine and signed, and opens on her phone. Only the nonce, which names the request it answers, shows that it answers an older one.",
      },
      {
        id: "expert-2",
        question: "A device's private key leaks and the vendor adds the device to the revocation list. What does that stop?",
        options: ["Nothing already issued: licenses the device holds keep working until their policy ends, but new requests are refused", "Everything, including licenses already issued", "Only requests signed in the future"],
        answer: 0,
        why: "Revocation is checked when a request arrives. In the toy a license already on the device carries its own last day and needs no server. Real services have more controls, which the device-trust lesson covers.",
      },
      {
        id: "expert-3",
        question: "Can you build a Widevine license server from Google's public documentation alone?",
        options: ["Yes, the formats are published", "No: the message formats and the certificate details are not public, and access goes through Google's licensee programme", "Yes, with the W3C EME specification"],
        answer: 1,
        why: "The public overview describes the proxy pattern and says device-side parts are for licensed integrators. EME does not define the formats of Widevine or any other key system, only those of Clear Key.",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "Widevine DRM overview (Google)", href: "https://developers.google.com/widevine/drm/overview", note: "The public description of the license proxy, the license service and what is left to licensees." },
  { title: "Encrypted Media Extensions (W3C)", href: "https://www.w3.org/TR/encrypted-media-2/", note: "Message types, setServerCertificate, and the privacy rules on identifiers and individualization." },
  { title: "RFC 7748: Elliptic Curves for Security (X25519)", href: "https://www.rfc-editor.org/rfc/rfc7748", note: "Section 6.1 gives the test vector. Ed25519 signatures are RFC 8032, https://www.rfc-editor.org/rfc/rfc8032, section 7.1." },
  { title: "RFC 5869: HKDF", href: "https://www.rfc-editor.org/rfc/rfc5869", note: "Appendix A.1, test case 1." },
  { title: "NIST SP 800-38D: Galois/Counter Mode", href: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf", note: "The rule that a key and nonce pair is used once (section 8). Test vectors from the NIST CAVP GCM set." },
]

export const meta: LessonMeta = {
  langs,
  code: ["license-exchange"],
  exercises: ["policy-bytes", "nonce-of", "check-request", "remember", "cdm-check"],
  levels,
  glossary,
  references,
}
