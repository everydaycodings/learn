import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  passkey: { term: "Passkey", definition: "A WebAuthn credential kept on a device or in a sync service. It holds a private key for one site and signs a challenge from that site. The site stores only the matching public key." },
  rp: { term: "Relying party (RP)", definition: "The website or service that relies on the passkey to know who is signing in. Here, example.com." },
  rpid: { term: "RP ID", definition: "The domain name a passkey belongs to, such as example.com. It has no scheme and no port. A page may use the passkey only if its host is the RP ID or a subdomain of it." },
  origin: { term: "Origin", definition: "Scheme, host and port of a page: https://login.example.com. The browser writes it into the data the device signs, so the server can see which page asked." },
  challenge: { term: "Challenge", definition: "A fresh random value the server sends at the start of every ceremony. The device signs data that contains it, so an old answer cannot be used again." },
  handle: { term: "User handle", definition: "An opaque id for the account, at most 64 bytes, stored inside the passkey and handed back at sign-in. It must not contain a name or email address." },
  credid: { term: "Credential id", definition: "A short random id that names one passkey. The server uses it to look up the stored public key." },
  discoverable: { term: "Discoverable credential", definition: "A passkey that the device can find by itself, with no help from the server. Sign-in can start without a username. Also called a resident key." },
  uv: { term: "User verification (UV)", definition: "The device checked who is there, with a fingerprint, face or PIN. A flag in the answer says whether it did. User presence (UP) only says someone touched the device." },
  be: { term: "BE and BS flags", definition: "Two bits in the answer. BE (backup eligible) says the passkey may be synced to other devices, and never changes. BS (backup state) says it is synced right now. BS without BE cannot be true." },
  counter: { term: "Signature counter", definition: "A number the device raises on each use and sends in the answer. A passkey that keeps no counter sends 0 every time." },
  attestation: { term: "Attestation", definition: "A statement signed by the device maker about which kind of device made the key. With attestation none, the server asks for no such statement." },
  authdata: { term: "Authenticator data", definition: "The bytes the device builds and signs: a hash of the RP ID, a flags byte and a counter, and at registration the new public key." },
  clientdata: { term: "Client data JSON", definition: "A small text the browser builds with the type of ceremony, the challenge and the page's origin. The device signs its SHA-256 hash." },
  cose: { term: "COSE key", definition: "A standard binary form for a public key. For ES256 it is 77 bytes: a few labelled fields, then the x and y numbers of the point." },
  conditional: { term: "Conditional UI", definition: "Passkey autofill: the browser shows Alice's passkeys in the username box as she clicks it, so one sign-in page works for passkeys and passwords." },
  sync: { term: "Synced passkey", definition: "A passkey whose private key is copied to a sync service, so it appears on all of the user's devices. A device-bound passkey stays on one device." },
  base64url: { term: "base64url", definition: "A way to write bytes as letters, digits, minus and underscore, with no padding. Three bytes become four characters. WebAuthn writes challenges and ids this way." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what a server does to register a passkey and to accept a sign-in, and what it stores.",
    minutes: 12,
    learned: [
      "Registration and sign-in are two ceremonies. In each, the server sends a one-time challenge and checks the answer.",
      "The server stores a public key, never a secret, so a leaked database gives an attacker nothing to sign in with.",
      "The RP ID is the site's name, and it decides which pages may use a passkey: the domain itself and its subdomains.",
    ],
    review: [
      { id: "q1", question: "example.com's database is stolen. What can the thief do with Alice's passkey records?", options: ["Sign in as Alice, because they hold her key", "Nothing: the records hold only public keys, counters and ids", "Sign in as Alice, but only on her own laptop"], answer: 1, why: "The server stores the public half. A public key checks a signature and cannot make one. The private key stays in Alice's device." },
      { id: "q2", question: "Alice's passkey was made with the RP ID example.com. Which page may use it?", options: ["Only https://login.example.com, where she made it", "https://login.example.com and https://app.example.com", "Any page whose address contains the text example.com"], answer: 1, why: "The RP ID covers the domain and every subdomain. Matching is by whole labels, so a page on login.example.com.evil.test does not belong to example.com." },
      { id: "q3", question: "Why is the challenge new for every sign-in?", options: ["So the answer proves it was made for this sign-in and cannot be sent again later", "So the page loads faster", "So Alice's private key changes each time"], answer: 0, why: "The device signs data that contains the challenge. An old answer holds an old challenge, which the server has already used or does not know." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the fields of both ceremonies and each check the server makes on the answer.",
    minutes: 14,
    learned: [
      "Registration options carry the challenge, the RP ID, a random user handle, the algorithms we accept and the passkeys she already has.",
      "A sign-in answer is checked in order: which passkey and account, the challenge, the origin, the RP ID hash, the flags, the signature, the counter.",
      "A counter that does not rise is a signal, not proof. Many synced passkeys always send 0.",
    ],
    review: [
      { id: "q1", question: "A sign-in starts with an empty allowCredentials list. What must the answer carry?", options: ["Nothing extra: the credential id is enough", "A user handle, so the server can find the account", "The user's password"], answer: 1, why: "With no username, the server does not know whom to look for. The answer returns the user handle stored inside the passkey, and the server finds the account from it." },
      { id: "q2", question: "Which check stops a recorded sign-in answer from being sent again?", options: ["The origin check", "The challenge, which is used once", "The RP ID hash"], answer: 1, why: "The recorded answer has the right origin and the right RP ID hash. Its challenge has already been used, and the server refuses a challenge twice." },
      { id: "q3", question: "The stored counter is 8 and the answer says 3. What does the standard say?", options: ["Reject: the key was cloned", "It is a signal, not proof. What to do is the site's own choice", "Ignore it: counters never matter"], answer: 1, why: "A copy, a faulty device or two answers handled out of order can all lower the number. The standard leaves the reaction to the site." },
      { id: "q4", question: "Why does the rpIdHash in Alice's answer match the hash of example.com when she signed in on login.example.com?", options: ["The device hashes the page's full address", "The hash is of the RP ID, and her passkey's RP ID is example.com", "The server rewrites the hash"], answer: 1, why: "The device hashes the RP ID the passkey was made with, not the page address. The page address goes in the client data as the origin." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the registration check, the sign-in check and the account rules around them.",
    minutes: 14,
    learned: [
      "The user handle must belong to the same account as the credential id, or one account's passkey could claim another.",
      "Burn a challenge on first sight, compare origins as whole text, and look at lengths before indexing.",
      "Never remove the last way in: ask for a second passkey or keep a recovery path first.",
    ],
    review: [
      { id: "q1", question: "A sign-in answer has Alice's credential id and Bob's user handle. What should the server do?", options: ["Sign in as Alice, because the key checked out", "Sign in as Bob, because the handle says so", "Refuse: the credential and the handle must belong to the same account"], answer: 2, why: "The signature proves someone holds Alice's key. A handle for another account is a sign the answer was changed or mixed up. Both pieces must agree." },
      { id: "q2", question: "Why is a challenge burned as soon as it is found, even when a later check fails?", options: ["To save memory", "So an attacker cannot keep trying the same challenge with different answers", "Because the standard forbids reading it twice"], answer: 1, why: "If a failed attempt left the challenge alive, an attacker could probe the checks one at a time against the same challenge. One look uses it up." },
      { id: "q3", question: "Which origin check is safe?", options: ["origin.startsWith(\"https://login.example.com\")", "origin is exactly one of our listed origins", "origin.includes(\"example.com\")"], answer: 1, why: "https://login.example.com.evil.test starts with our text and contains example.com. Only whole-text matches against a list refuse it." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use a library for the checks, decide on synced passkeys and recovery, and see which check stops which attack.",
    minutes: 14,
    learned: [
      "Real code uses a maintained library. You supply the expected challenge, origin and RP ID.",
      "Synced passkeys are convenient and easy to recover. Device-bound passkeys are stricter. Offer more than one passkey per account.",
      "A recovery path is the weakest door of the account. Do not fall back to a text message or an email link without care.",
    ],
    review: [
      { id: "q1", question: "A site turns off the origin check because the RP ID hash is checked anyway. What does it lose?", options: ["Nothing: they check the same thing", "A second line of defence: the origin says which page asked, the hash only says which RP ID", "The ability to read the counter"], answer: 1, why: "The hash names the RP ID, which many pages share. The origin names the exact page. The standard says to validate both." },
      { id: "q2", question: "Alice has one passkey, on her only laptop, and no recovery code. The laptop is lost. What is the weakness?", options: ["Passkeys expire after a year", "The site has no way to let her in that is as strong as the passkey was", "The server must delete her account"], answer: 1, why: "Whatever lets her back in, such as an emailed link or a text, becomes the real strength of the account. Plan for a second passkey and recovery codes before the loss." },
      { id: "q3", question: "Why do most sites ask for attestation none?", options: ["Other values are not allowed", "They do not need to know the device model, and checking attestation needs trust anchors the site must keep up to date", "none makes the signature stronger"], answer: 1, why: "Attestation none is the default. A site that wants a vendor statement must collect trusted root certificates and decide what to trust. Most sites have no need." },
    ],
  },
]

const references: Reference[] = [
  { title: "Web Authentication: An API for accessing Public Key Credentials, Level 3 (W3C)", href: "https://www.w3.org/TR/webauthn-3/", note: "Sections 7.1 and 7.2 list the server's steps. 6.1.1 covers the counter, 6.1.3 the backup flags, 5.11 related origins, 13.4.9 the origin, 16.2 a test vector." },
  { title: "Passkey form autofill (web.dev)", href: "https://web.dev/articles/passkey-form-autofill", note: "autocomplete=\"username webauthn\" and mediation: conditional." },
  { title: "NIST SP 800-63B-4, Appendix B: Syncable Authenticators", href: "https://pages.nist.gov/800-63-4/sp800-63b/syncable/", note: "What synced keys may be used for, and the AAL3 limit." },
  { title: "SimpleWebAuthn server documentation", href: "https://simplewebauthn.dev/docs/packages/server", note: "One maintained library that does these checks." },
]

export const meta: LessonMeta = { langs, code: ["passkey-app", "webauthn-flow"], exercises: ["backup-state", "counter-signal", "rp-id-allows", "read-credential-id", "find-account"], levels, glossary, references }
