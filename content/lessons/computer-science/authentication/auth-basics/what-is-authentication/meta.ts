import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  identification: { term: "Identification", definition: "Saying who you are: a user name, an email address. It is a claim, and anyone can make it." },
  authentication: { term: "Authentication", definition: "Proving that a claim of identity is true, for example by showing a secret that only the real person should have. Often shortened to authn." },
  authorization: { term: "Authorization", definition: "Deciding what an already-identified user may do: read this page, delete that file. Often shortened to authz. It needs authentication first." },
  factor: { term: "Factor", definition: "A kind of proof. There are three: something you know, something you have and something you are. Two proofs of the same kind are one factor." },
  credential: { term: "Credential", definition: "An everyday word for what you present to log in, such as a password or a key. NIST SP 800-63B mostly speaks of authenticators and does not define credential as a single object." },
  authenticator: { term: "Authenticator", definition: "NIST's word for the thing the user controls and proves: a password, a phone that makes codes, a security key. Authentication means verifying that the claimant controls one or more authenticators." },
  verifier: { term: "Verifier", definition: "The party that checks the proof: here, the example.com server. In NIST SP 800-63B it is a role of the credential service provider, or of an identity provider in federated login." },
  claimant: { term: "Claimant", definition: "The party that claims an identity and is being authenticated: alice, or someone pretending to be her." },
  aal: { term: "AAL", definition: "Authenticator assurance level, a NIST scale from 1 to 3 for how sure a login makes the site. AAL1: one factor is enough. AAL2: two different factors. AAL3: two factors with a hardware-protected key that resists phishing." },
  nonce: { term: "Nonce", definition: "A number used once: a fresh value the server picks for each login attempt, so that an answer made for one attempt is useless for any other." },
  hmac: { term: "HMAC", definition: "A keyed fingerprint of a message. Only someone with the key can make it, and the key cannot be recovered from it. Covered in the HMAC lesson." },
  constanttime: { term: "Constant-time comparison", definition: "A comparison that looks at every byte and takes the same time wherever the two values differ, so timing reveals nothing about how much matched." },
  replay: { term: "Replay", definition: "Sending a copy of a genuine message again later. If the check cannot tell a copy from the original, the copy works." },
  phishing: { term: "Phishing", definition: "A fake site that looks like the real one and collects what the user types, then uses it at the real site." },
  stuffing: { term: "Credential stuffing", definition: "Trying user name and password pairs that leaked from one site on other sites, because people reuse passwords." },
  session: { term: "Session", definition: "What the site remembers after a successful login, usually a random value in a cookie that stands for alice, so she does not log in again on every page." },
  base64: { term: "Base64", definition: "A way to write any bytes using only 64 safe text characters. It is an encoding, not encryption: anyone can reverse it with no key." },
  realm: { term: "Realm", definition: "In HTTP Basic, a name the server sends to say which area of the site the login is for. Here it is example.com." },
  tls: { term: "TLS", definition: "Transport Layer Security, the encryption under HTTPS. It keeps people on the network from reading or changing what passes between browser and server." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Tell identification, authentication and authorization apart, and say what makes two proofs one factor or two.",
    minutes: 12,
    learned: [
      "A site asks three questions in order: who do you say you are, can you prove it, what may you do",
      "A proof is something you know, have or are, and two of the same kind are one factor",
      "Different proofs stop different attacks, and none of them protects the login after it has happened",
    ],
    review: [
      { id: "i1", question: "alice types her user name and the site shows her page without asking for anything else. Which step is missing?", options: ["Identification", "Authentication", "Authorization"], answer: 1, why: "She made a claim (identification) and the site acted on it with no proof. Anyone could type alice." },
      { id: "i2", question: "A site asks for a password and then for the name of your first pet. How many factors is that?", options: ["Two", "One", "Three"], answer: 1, why: "Both are things you know. A factor is a kind of proof, and the same attack (a fake site, a leak, a guess) gets both." },
      { id: "i3", question: "Which proof pair counts as two factors?", options: ["A password and a PIN", "A password and a code from your phone", "Two different passwords"], answer: 1, why: "Something you know plus something you have. A password and a PIN are both things you know." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the five steps every login repeats, say where each attack hits, and place each technique on the map.",
    minutes: 12,
    learned: [
      "Claim, challenge, proof, verify, remember: the loop under every login",
      "Phishing and stuffing hit the proof, replay hits the check, theft hits what the site remembers",
      "401 means we do not know who you are, 403 means we do and the answer is no",
      "NIST's words: claimant, authenticator, verifier, and the three assurance levels",
      "OAuth 2.0 is about authorization, and OpenID Connect adds the authentication",
    ],
    review: [
      { id: "h1", question: "A list of passwords stolen from another site is tried on example.com. Which step does this attack?", options: ["Claim and proof: the attacker supplies both", "Remember: the attacker steals the cookie", "Challenge: the attacker forges the nonce"], answer: 0, why: "The attacker makes a claim (a name from the list) and gives a proof (its leaked password). The loop itself works as designed." },
      { id: "h2", question: "alice is logged in and asks for /admin, which only admins may open. The right status is:", options: ["401", "403", "200"], answer: 1, why: "The site knows who she is and the answer is no. 401 is for a caller it cannot identify." },
      { id: "h3", question: "An app asks alice for permission to read her calendar. Which is this?", options: ["Authentication", "Authorization (OAuth 2.0)", "Identification"], answer: 1, why: "OAuth 2.0 hands an app permission to act. It does not by itself say who the user is. OpenID Connect adds that." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a challenge-response login with HMAC where the secret is never sent and a copy of an answer is refused.",
    minutes: 14,
    learned: [
      "An answer that covers the site, the user and the nonce proves the secret without sending it",
      "The server checks in order: the nonce was issued, it is unspent, the answer fits (in constant time)",
      "A spent nonce is refused even when the answer is right, which is what stops a replay",
      "This design needs the server to keep the secret itself, which is why password sites do not use it",
    ],
    review: [
      { id: "b1", question: "Why does the answer include example.com and alice, not only the nonce?", options: ["So the answer fits one site and one user, not any other that shares a nonce", "So the answer is longer", "So the server need not know the secret"], answer: 0, why: "Whatever is signed is what the answer vouches for. Without the site and user, an answer could be moved to another site or account." },
      { id: "b2", question: "The server checks the answer first and the used list last. A copied correct answer arrives. What happens?", options: ["It is refused as already used", "It is accepted", "It is refused as a bad response"], answer: 1, why: "The copy is a correct answer, so it passes the comparison. Only a check of the spent list before accepting stops it." },
      { id: "b3", question: "Why compare answers in constant time?", options: ["So the comparison is faster", "So the time taken does not show how many leading characters were right", "So the answer is hidden"], answer: 1, why: "A plain comparison stops at the first difference. An attacker timing many tries could learn the answer one character at a time." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use HTTP Basic authentication for real, and show what a captured login gives away and what a spent nonce stops.",
    minutes: 12,
    learned: [
      "Basic sends base64 of user:password, so over plain HTTP the capture is the password",
      "Basic is only as safe as the TLS under it, and even then the server receives the password on every request",
      "A fresh single-use nonce makes a captured answer useless, and gives away no password",
      "Challenge-response with a human-chosen secret can still be guessed offline from a capture",
    ],
    review: [
      { id: "e1", question: "An attacker copies a Basic header from plain HTTP. What can they do?", options: ["Nothing: base64 is encrypted", "Decode it to read alice's password, and replay it", "Only replay it, the password stays hidden"], answer: 1, why: "Base64 has no key. Decoding the header gives user:password, and sending the header again logs in." },
      { id: "e2", question: "Basic over HTTPS stops a copy off the network. What still goes wrong?", options: ["Nothing", "A fake site or a compromised server still receives the real password", "The header becomes base64 again"], answer: 1, why: "TLS protects the wire. It does not help when the password is typed into a phishing site, and Basic hands the real password to any server that asks." },
      { id: "e3", question: "Why do real password sites not use HMAC challenge-response with the password as the secret?", options: ["HMAC is too slow", "The server would have to store the password in usable form, and a short secret can be guessed offline from a capture", "Nonces cannot be made"], answer: 1, why: "A server holding a recoverable secret loses every account when it is breached, and anyone who captures a nonce and answer can try guesses offline." },
    ],
  },
]

const references: Reference[] = [
  { title: "NIST SP 800-63B-4: Authentication and Authenticator Management (final, August 2025)", href: "https://pages.nist.gov/800-63-4/sp800-63b/", note: "The words claimant, authenticator and verifier, and the three authenticator assurance levels (the AAL page)." },
  { title: "RFC 7617: The 'Basic' HTTP Authentication Scheme", href: "https://www.rfc-editor.org/rfc/rfc7617", note: "Section 2 gives the user:password format, the first-colon rule and the realm challenge. Section 4 says Basic is safe only over a secure transport." },
  { title: "RFC 9110: HTTP Semantics, sections 15.5.2 and 15.5.4", href: "https://www.rfc-editor.org/rfc/rfc9110", note: "401 Unauthorized must carry a WWW-Authenticate challenge. 403 Forbidden means the server understood the request and refuses it." },
  { title: "OWASP Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html", note: "Transmit credentials only over TLS, generic error messages, multi-factor authentication, and breached-password checks against credential stuffing." },
]

export const meta: LessonMeta = {
  langs,
  code: ["challenge", "basic"],
  exercises: ["status-code", "factor-count", "answer-for", "check-login", "parse-basic"],
  levels,
  glossary,
  references,
}
