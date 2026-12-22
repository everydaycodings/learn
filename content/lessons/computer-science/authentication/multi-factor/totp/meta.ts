import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  factor: { term: "Factor", definition: "A kind of proof of identity: something you know (a password), something you have (a phone or key) or something you are (a fingerprint). Two-factor sign-in needs proof from two different kinds." },
  otp: { term: "One-time code", definition: "A short code that works for one sign-in and is useless afterwards. The six digits in an authenticator app are one." },
  hotp: { term: "HOTP", definition: "HMAC-based one-time password, RFC 4226. A code made from a shared secret and a counter that goes up by one each time." },
  totp: { term: "TOTP", definition: "Time-based one-time password, RFC 6238. HOTP where the counter is the number of 30-second steps since 1 January 1970, so no counter has to be kept in sync." },
  hmac: { term: "HMAC", definition: "A keyed fingerprint: a hash that mixes in a secret key, so only someone holding the key can make or check it. HOTP uses HMAC with SHA-1, which gives 20 bytes." },
  step: { term: "Time step", definition: "A 30-second slice of the clock. The step number is the unix time divided by 30, with the remainder dropped. Every moment inside one step has the same step number and so the same code." },
  unix: { term: "Unix time", definition: "The number of seconds since 1 January 1970 (UTC). Every computer can read it, and it is the same everywhere in the world at the same moment." },
  truncation: { term: "Dynamic truncation", definition: "How HOTP cuts 20 bytes down to a number. The last 4 bits of the last byte pick a position, and four bytes from there (with the top bit cleared) make a number below 2 to the power 31." },
  base32: { term: "Base32", definition: "RFC 4648 text form of bytes using the 32 characters A to Z and 2 to 7. Each character is 5 bits. Authenticator apps show and accept secrets in it because it avoids look-alikes such as 0 and O." },
  uri: { term: "otpauth link", definition: "A link that starts otpauth://totp/ and holds the account name, the secret in base32, the issuer and the settings. The QR code you scan when you enrol is this text." },
  enrol: { term: "Enrolment", definition: "Setting up the second factor: the server makes a secret, the user stores it in an app, and the user proves it works by typing one code before the server turns the factor on." },
  window: { term: "Window", definition: "How many steps either side of the server's current step it still accepts. A window of one step accepts three codes at a time and covers clocks that disagree by a little." },
  replay: { term: "Replay", definition: "Sending a code that was valid again. A server stops it by remembering the last step it accepted and refusing any code from that step or an older one." },
  ratelimit: { term: "Rate limit", definition: "A cap on wrong attempts, for example locking after five. Without one, six digits can simply be guessed: there are only one million of them." },
  recovery: { term: "Recovery codes", definition: "A handful of single-use codes made when the factor is set up, kept by the user, for the day the phone is lost. The server stores only their hashes." },
  phishing: { term: "Phishing", definition: "Tricking a person into giving secrets to a fake page that looks like the real one." },
  relay: { term: "Real-time relay", definition: "A phishing page that passes what alice types to the real site at once, so a one-time code is still fresh when it arrives. Also called an adversary-in-the-middle proxy." },
  passkey: { term: "Passkey", definition: "A sign-in credential based on a key pair. The private key stays on the device and signs a challenge together with the site's name, so a fake site gets nothing the real site accepts." },
}

const levels: LevelMeta[] = [
  {
    id: "idea", title: "The idea", promise: "Explain why a code from your phone proves something a password cannot, and what the server checks.", minutes: 12,
    learned: ["A second factor means a stolen password alone is not enough", "Phone and server share a secret and a clock, and each makes the same six digits", "The server accepts three codes at a time, to forgive small clock differences", "Codes by SMS, apps, push and hardware keys differ a lot in strength"],
    review: [
      { id: "q1", question: "A site you use leaks its password list. Why does a second factor still help you at another site?", options: ["It makes your password longer", "An attacker who has only the password still lacks the code from your phone", "It hides your password from the second site"], answer: 1, why: "The password is one proof. The code is a second proof that lives on your phone, so a leaked or reused password alone does not get in." },
      { id: "q2", question: "Alice's phone and the server never talk while a code is made. How do they get the same six digits?", options: ["The server texts the code to the phone", "They share a secret and both read the clock", "The phone sends each code to the server first"], answer: 1, why: "Both feed the same secret and the same step number into the same recipe. Nothing is sent when the code is made." },
      { id: "q3", question: "With a window of one step either side, how many different codes does the server accept at one moment?", options: ["1", "3", "6"], answer: 1, why: "The step before, the current step and the step after: three codes." },
    ],
  },
  {
    id: "how", title: "How it works", promise: "Follow a code from the clock to six digits, and say how enrolment and checking work.", minutes: 12,
    learned: ["Step = floor(unix time / 30), written as 8 bytes", "HMAC-SHA-1 of those bytes gives 20 bytes; dynamic truncation picks 4 and the last six digits are the code", "Enrolment moves a base32 secret by QR code, then proves it with one typed code", "The server checks a window, refuses a step it already used and limits wrong guesses"],
    review: [
      { id: "q1", question: "A digest ends in the byte 0x5a. Where does dynamic truncation start reading?", options: ["Position 5", "Position 10", "Position 90"], answer: 1, why: "It uses the low 4 bits of the last byte. 0x5a has low half a, which is 10. RFC 4226 section 5.4 uses exactly this digest." },
      { id: "q2", question: "The code is 026920. A server stores it as the number 26920 and compares text. What goes wrong?", options: ["Nothing, the digits are the same", "A correct code is refused, because the text 026920 never equals 26920", "The code is accepted twice"], answer: 1, why: "The leading zero is part of the code. Pad to the full length before comparing." },
      { id: "q3", question: "A code from the previous step is still inside the window. When does the server still refuse it?", options: ["Never, it is inside the window", "When that step, or a newer one, was already accepted", "When it is older than 30 seconds"], answer: 1, why: "The server keeps the last accepted step and refuses any code at or below it. Being in the window only makes a code checkable." },
      { id: "q4", question: "Why does the app confirm one typed code before the factor is turned on?", options: ["To make the secret longer", "To prove alice stored the secret correctly before she can be locked out", "To change the secret"], answer: 1, why: "If she scanned wrongly and nothing was checked, the next sign-in would fail for good. One working code proves the app and server agree." },
    ],
  },
  {
    id: "build", title: "Build it", promise: "Write the time step, the counter bytes, truncation, the code, base32 and a checker with replay refusal.", minutes: 13,
    learned: ["The counter is 8 bytes, biggest first, and needs division, not 32-bit shifts, in JavaScript", "Leading zeros must be kept in the code", "The checker must refuse used steps and compare in constant time", "RFC vectors prove the code is right"],
    review: [
      { id: "q1", question: "Counter 1 as 8 bytes, as HOTP wants it:", options: ["01 00 00 00 00 00 00 00", "00 00 00 00 00 00 00 01", "00 00 00 01"], answer: 1, why: "Eight bytes, biggest first, so the 1 is last. The first option is the wrong byte order and the third is only four bytes." },
      { id: "q2", question: "Your TypeScript counter uses counter >> 8 in a loop. What goes wrong?", options: ["Nothing", "Above 2 to the power 32 the shifts wrap, so the bytes are wrong", "It runs out of memory"], answer: 1, why: "JavaScript bit operations work on 32 bits. A step number such as 4294967297 needs division by 256 instead." },
      { id: "q3", question: "Why compare the typed code and the expected code in constant time?", options: ["It is faster", "Timing should not reveal how many digits matched", "The standard requires lower case"], answer: 1, why: "A comparison that stops at the first difference leaks, through timing, how far a guess matched." },
    ],
  },
  {
    id: "expert", title: "Use it for real", promise: "Pick a maintained library, defend an account against guessing, and say exactly what TOTP does and does not stop.", minutes: 13,
    learned: ["Use a maintained library for codes and keep your own work to storage, limits and recovery", "A real-time relay beats TOTP inside the window, and passkeys are the fix", "Replay refusal, a guess limit and hashed recovery codes are all needed", "NIST and OWASP treat SMS as restricted and app codes as not phishing-resistant"],
    review: [
      { id: "q1", question: "Alice types her code on a fake page, which passes it to the real site 15 seconds later. What happens with a one-step window?", options: ["The real site refuses it, since the code is used up", "The real site accepts it: it is still inside the window", "Her phone detects the fake page"], answer: 1, why: "The fake page forwards a fresh code before the window closes. TOTP has no idea which site the code was typed on." },
      { id: "q2", question: "Why do passkeys stop that relay?", options: ["They are longer than six digits", "The signed answer includes the site's name, so a fake site's answer is useless at the real one", "They expire faster"], answer: 1, why: "The browser tells the key which site it is on. A signature made for the fake site fails the real site's check." },
      { id: "q3", question: "An attacker knows alice's password and can try 10 codes a second with no limit. About how long to try all one million codes?", options: ["About 28 hours", "About 17 minutes", "About 3 days"], answer: 0, why: "1,000,000 divided by 10 is 100,000 seconds, which is about 27.8 hours. With three valid codes at once, the expected time to a hit is about a quarter of that, and a limit makes it far worse." },
      { id: "q4", question: "Why are recovery codes stored as hashes?", options: ["So a database leak does not hand out working codes", "So they can be shown to the user again", "To make them shorter"], answer: 0, why: "A recovery code skips the second factor. Anyone who reads plain codes from a leaked database would skip it too." },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 4226: HOTP: An HMAC-Based One-Time Password Algorithm", href: "https://www.rfc-editor.org/rfc/rfc4226", note: "Section 5.3 is dynamic truncation, 5.4 the worked example, Appendix D the test values the code is checked against, section 7 the throttling advice." },
  { title: "RFC 6238: TOTP: Time-Based One-Time Password Algorithm", href: "https://www.rfc-editor.org/rfc/rfc6238", note: "Section 4 defines the time step, section 5.2 the window and the rule that a code works once. Appendix B has the vectors." },
  { title: "NIST SP 800-63B-4: Authenticators (digital identity guidelines, revision 4)", href: "https://pages.nist.gov/800-63-4/sp800-63b/authenticators/", note: "Restricted status of the phone network (SMS and voice), phishing resistance, one-time codes and attempt limits." },
  { title: "Key URI Format (Google Authenticator wiki, archived)", href: "https://github.com/google/google-authenticator/wiki/Key-Uri-Format", note: "The de facto format of the otpauth link inside the QR code. The repository was archived in April 2021, and the page is still what apps follow." },
  { title: "OWASP Multifactor Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html", note: "Practical rules for TOTP, push, recovery codes and phishing-resistant factors." },
]

export const meta: LessonMeta = {
  langs,
  code: ["totp", "mfa"],
  exercises: ["time-step", "counter-bytes", "truncate", "hotp", "base32-decode", "verify-code"],
  levels,
  glossary,
  references,
}
