import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  challenge: { term: "Challenge", definition: "What a server sends in WWW-Authenticate to say how to prove who you are: a scheme name and some parameters. One 401 answer can hold several challenges." },
  scheme: { term: "Authentication scheme", definition: "The name of one way to prove yourself: Basic, Digest or Bearer. It is the first word of a challenge and of the Authorization header, and it is not case-sensitive." },
  authparam: { term: "Auth-param", definition: "A name=value pair after the scheme, such as realm=\"example.com\". The value may be a plain word or a quoted string. A name may appear once per challenge." },
  realm: { term: "Realm", definition: "A name the server sends to say which area the login is for. Together with the site's address it forms the protection space, the set of pages one login covers." },
  quoted: { term: "Quoted string", definition: "Text in double quotes. Inside, a backslash makes the next character plain, so a quote mark can be part of the text, and a comma does not end the list." },
  token68: { term: "token68", definition: "A challenge or credential that is one run of base64-like characters instead of a list of name=value pairs. Basic credentials are written this way." },
  base64: { term: "Base64", definition: "A way to write any bytes using only 64 safe text characters. It is an encoding, not encryption: anyone can reverse it with no key." },
  tls: { term: "TLS", definition: "Transport Layer Security, the encryption under HTTPS. It keeps people on the network from reading or changing what passes between browser and server." },
  hash: { term: "Hash", definition: "A fingerprint of some text: the same text always gives the same fixed-size value, and the text cannot be worked out from it. SHA-256 gives 64 hex characters, MD5 gives 32. Covered in the SHA-256 lesson." },
  nonce: { term: "Nonce", definition: "A number used once: a fresh value the server picks for each challenge, so that an answer made for one challenge is useless for another." },
  cnonce: { term: "cnonce", definition: "The client's own one-time value. It goes into the hash too, so a server cannot pick a nonce that makes the client reveal something useful (a chosen-plaintext attack)." },
  nc: { term: "nc (nonce count)", definition: "A counter, written as exactly 8 hex digits, of the requests the client has sent with one nonce. The server remembers the highest count it accepted and refuses any that does not rise." },
  ha1: { term: "HA1", definition: "In Digest, the hash of user:realm:password. A server that checks Digest has to store it, and since the response is made from it, whoever holds it can log in without knowing the password." },
  bearer: { term: "Bearer token", definition: "A secret string that proves access to whoever holds it, with no further check of who is holding it, like cash. Covered in the bearer tokens lesson." },
  scope: { term: "Scope", definition: "A word naming one kind of access, such as read or write. An access token lists the scopes it was given." },
  replay: { term: "Replay", definition: "Sending a copy of a genuine message again later. If the check cannot tell a copy from the original, the copy works." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Read the way HTTP asks for a login: a 401 with challenges, an Authorization header in reply, and 403 when the answer is no.",
    minutes: 12,
    learned: [
      "A 401 answer must carry a WWW-Authenticate header listing at least one challenge",
      "A challenge is a scheme name and parameters such as realm; the client picks a scheme and answers in the Authorization header",
      "401 means the server did not accept who you are, 403 means it knows you and refuses",
      "Basic, Digest and Bearer are three answers to the same question, and they leak different things",
    ],
    review: [
      { id: "i1", question: "A request has no Authorization header. What must the 401 answer contain?", options: ["A WWW-Authenticate header with at least one challenge", "A session cookie", "Nothing more: the status says it all"], answer: 0, why: "RFC 9110 section 11.6.1: a server generating a 401 must send WWW-Authenticate with at least one challenge, so the client knows how to answer." },
      { id: "i2", question: "alice sends the right password and asks for /admin. She is not an admin. Which status is right?", options: ["401", "403", "404 is the only option"], answer: 1, why: "The server knows who she is and refuses. A new challenge would not help, so it answers 403 Forbidden." },
      { id: "i3", question: "In Basic realm=\"example.com\", what is realm=\"example.com\" called?", options: ["The scheme", "An auth-param", "The credentials"], answer: 1, why: "Basic is the scheme. realm=\"example.com\" is an authentication parameter, a name and a value after the scheme." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a challenge, a Basic header, a Digest response and a Bearer error from the first byte to the last.",
    minutes: 12,
    learned: [
      "A challenge list is split at commas outside quotes, and a piece with name=value belongs to the challenge before it",
      "Basic sends the password as base64, so it needs TLS on every request, and browsers keep sending it, which makes logout awkward",
      "Digest sends a hash of HA1, a nonce, a count, the client's own cnonce and the request, so the password never travels",
      "A Bearer reply says why it failed: invalid_token (401), insufficient_scope (403), invalid_request (400), and no error code when nothing was sent",
    ],
    review: [
      { id: "h1", question: "Bearer realm=\"example.com\", Basic realm=\"example.com, staff\". How many challenges is this?", options: ["Three, one for each comma", "Two", "One"], answer: 1, why: "The comma inside the quotes is part of the realm. The commas outside split the list, and a new scheme word starts a new challenge: Bearer and Basic." },
      { id: "h2", question: "In Digest, which value does the server need to have stored to check alice?", options: ["Her password", "HA1, the hash of user:realm:password", "Only the nonce"], answer: 1, why: "The response is made from HA1, so the server needs HA1, not the password. That also makes HA1 as valuable as the password for this site." },
      { id: "h3", question: "A valid token is sent, but it lacks the scope the page needs. What does the resource server answer?", options: ["401 with error=\"invalid_token\"", "403 with error=\"insufficient_scope\"", "400 with error=\"invalid_request\""], answer: 1, why: "The token is genuine and does not give enough access. RFC 6750 section 3.1 says 403 with insufficient_scope, and the scope needed may be named." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a challenge reader, the Digest response, a nonce-count check and a Bearer reply that gives the right status and error.",
    minutes: 14,
    learned: [
      "Reading a header means splitting at commas outside quotes, then telling a parameter from a new scheme",
      "The Digest response is a hash of HA1, nonce, nc, cnonce, auth and HA2, and the RFC 7616 Mufasa vectors check it",
      "The server counts nc per nonce, accepts only a rising count, and records it only after a valid response",
      "The error body of a Bearer reply is a decision table, and each failure has its own status",
    ],
    review: [
      { id: "b1", question: "Why does the server record a nonce count only after the response checked out?", options: ["To save memory", "So a stranger sending a huge count with junk cannot use up the real user's counts", "Because the count is secret"], answer: 1, why: "If any request moved the count, one junk request with nc=ffffffff would make every later honest request look like a replay." },
      { id: "b2", question: "The same Digest request arrives a second time with the same nonce and nc. What should the server do?", options: ["Accept it: the response is right", "Refuse it as a replay", "Send a new nonce and accept it"], answer: 1, why: "The count must rise. A repeated count means the request is a copy, even though its response is correct." },
      { id: "b3", question: "Which change turns the correct Digest response into a wrong one?", options: ["Writing cnonce before nc in the hashed text", "Writing the user name in capitals in a comment", "Using a longer password"], answer: 0, why: "The parts go into the hash in a fixed order. A different order is a different text, so a different hash." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Choose the right scheme for a real service, and show what each one gives away when a request, a database or a log leaks.",
    minutes: 13,
    learned: [
      "Basic over TLS is simple and fine for scripts, and it sends the real password every time",
      "Digest keeps the password off the wire, but the server must store HA1 and cannot use a slow salted hash, so most sites chose TLS with a login form instead",
      "A Bearer token goes in the Authorization header, never in the URL, because URLs are logged and remembered",
      "Whatever each scheme gives up on a copied request, a stolen table or a log, can be tested by running it",
    ],
    review: [
      { id: "e1", question: "A database backup leaks. Which scheme loses the most?", options: ["Basic, with a slow salted hash of each password", "Digest, which stores HA1", "Bearer, with a hash of each token"], answer: 1, why: "HA1 is all a Digest response is made from. The thief logs in without cracking anything. A slow salted hash must be guessed, and a hashed random token cannot be." },
      { id: "e2", question: "Why must an access token not travel in the URL?", options: ["URLs are too short", "URLs are written to logs and browser history and can leak in Referer headers", "The server cannot read URLs"], answer: 1, why: "The request line is in every common access log, and the address can be kept in history. RFC 9700 says clients must not do it." },
      { id: "e3", question: "Basic over TLS, a copied request. What does an attacker on the network get?", options: ["The password, in base64", "Only encrypted bytes", "The user name only"], answer: 1, why: "TLS hides the whole request, headers and path included. The risk moves to the server, its logs and any site that asks for the password." },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 9110: HTTP Semantics, section 11 (HTTP Authentication)", href: "https://www.rfc-editor.org/rfc/rfc9110#section-11", note: "Schemes, auth-params, realms, the challenge and credentials grammar, WWW-Authenticate and Authorization, and 401, 403 and 407." },
  { title: "RFC 7617: The 'Basic' HTTP Authentication Scheme", href: "https://www.rfc-editor.org/rfc/rfc7617", note: "The user-id:password format, the charset parameter (UTF-8 in NFC) and the warning that Basic is safe only over a secure transport." },
  { title: "RFC 7616: HTTP Digest Access Authentication", href: "https://www.rfc-editor.org/rfc/rfc7616", note: "The response calculation, nc and cnonce, userhash, MD5 marked NOT RECOMMENDED, the stored HA1 (section 5.2), and the Mufasa test vectors of section 3.9.1." },
  { title: "RFC 6750: The OAuth 2.0 Authorization Framework: Bearer Token Usage", href: "https://www.rfc-editor.org/rfc/rfc6750", note: "The Authorization: Bearer header, and the error codes invalid_request, invalid_token and insufficient_scope in WWW-Authenticate." },
  { title: "RFC 9700: Best Current Practice for OAuth 2.0 Security, section 4.3.2", href: "https://www.rfc-editor.org/rfc/rfc9700#section-4.3.2", note: "Access tokens end up in browser history when put in a URL: clients must not pass them in a query parameter." },
]

export const meta: LessonMeta = {
  langs,
  code: ["basic-auth", "digest"],
  exercises: ["unquote", "parse-challenges", "digest-response", "check-nc", "bearer-reply"],
  levels,
  glossary,
  references,
}
