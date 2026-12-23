import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  oauth: { term: "OAuth 2.0", definition: "A standard (RFC 6749) for letting an app act for a person at another service with a limited token instead of the person's password. It is about permission, not about who someone is." },
  authorization: { term: "Authorization", definition: "Deciding what someone or something may do. OAuth is an authorization standard. Authentication, which is proving who you are, is a different question." },
  owner: { term: "Resource owner", definition: "The person whose data it is and who can say yes to sharing it. Here, alice." },
  client: { term: "Client", definition: "The app that wants to act for the resource owner. Here, printshop.example. It is called a client because it asks the other servers for things." },
  asrv: { term: "Authorization server", definition: "The server that signs the owner in, asks for consent and hands out tokens. Here, example.com's sign-in pages and token endpoint." },
  rsrv: { term: "Resource server", definition: "The server that holds the data and checks every token before it answers. Here, the photo API at api.example.com." },
  scope: { term: "Scope", definition: "A named permission, such as photos:read. The client asks for scopes, the owner approves them, and the token holds exactly those." },
  consent: { term: "Consent", definition: "The screen where the owner sees what the client asks for and allows or refuses it." },
  redirect: { term: "Redirect", definition: "A web server's answer that says: go to this other address. OAuth uses redirects to send alice's browser from the app to the sign-in page and back." },
  redirecturi: { term: "Redirect URI", definition: "The address the authorization server sends alice's browser back to, with the code. The client registers it in advance, and the server compares it letter for letter." },
  code: { term: "Authorization code", definition: "A short-lived one-use ticket that the authorization server gives to the client through alice's browser. The client swaps it for tokens at the token endpoint." },
  token: { term: "Access token", definition: "What the client shows the resource server to prove that alice approved it. It names a scope and an expiry and is not alice's password." },
  bearer: { term: "Bearer token", definition: "A token that works for whoever holds it, like cash. The resource server does not ask who is holding it, so it must travel only over TLS and be kept out of logs." },
  frontchannel: { term: "Front channel", definition: "Messages that travel through alice's browser, in addresses and redirects. Alice, her browser extensions and her history can all see them." },
  backchannel: { term: "Back channel", definition: "A direct connection from the client's server to the authorization server over TLS. Nothing on alice's device sees it." },
  state: { term: "state", definition: "A random value the client sends in the request and checks when the browser comes back. It ties the callback to the sign-in that alice's own session started." },
  csrf: { term: "Cross-site request forgery", definition: "Making alice's browser send a request she did not mean to send. In OAuth, a planted link can deliver the attacker's code to alice's session." },
  pkce: { term: "PKCE", definition: "Proof Key for Code Exchange, RFC 7636 (said \"pixie\"). The client makes a secret verifier, sends only its SHA-256 fingerprint, and shows the verifier when it swaps the code. A copied code is useless without it." },
  verifier: { term: "code_verifier", definition: "The PKCE secret: a random string of 43 to 128 characters that the client keeps. RFC 7636 asks for at least 256 bits of randomness." },
  challenge: { term: "code_challenge", definition: "The PKCE fingerprint sent in the request: BASE64URL(SHA256(verifier)) for the S256 method." },
  b64url: { term: "base64url", definition: "Base64 with - and _ in place of + and /, and without the = padding, so the text is safe inside a URL. Three bytes become four characters." },
  pct: { term: "Percent-encoding", definition: "Writing a character that means something in a URL as a percent sign and two hex digits. A space is %20, a colon is %3A." },
  public: { term: "Public client", definition: "A client that cannot keep a secret: a mobile app, a desktop app or a single-page app, whose code is in the hands of every user." },
  confidential: { term: "Confidential client", definition: "A client that can keep a secret because its code runs on a server the owner controls. It can prove who it is to the token endpoint with a secret or a key." },
  grant: { term: "Grant type", definition: "One way for a client to get a token: the authorization code grant, the client credentials grant, the device grant and so on." },
  cc: { term: "Client credentials grant", definition: "The client gets a token for itself, with no person involved. For one server calling another. RFC 6749 section 4.4; only for confidential clients." },
  device: { term: "Device authorization grant", definition: "RFC 8628. A TV shows a short code and an address. The person enters the code on a phone, and the TV polls until it is approved." },
  implicit: { term: "Implicit grant", definition: "An old grant that put the access token straight in the redirect address. RFC 9700 says clients should not use it." },
  ropc: { term: "Password grant", definition: "An old grant where the client collects the user's password and sends it to the token endpoint. RFC 9700 says it must not be used." },
  oauth21: { term: "OAuth 2.1", definition: "A draft in the IETF (draft-ietf-oauth-v2-1) that gathers the current rules into one document: PKCE for all, no implicit grant, no password grant, exact redirect matching. Not an RFC yet." },
  oidc: { term: "OpenID Connect", definition: "A layer on top of OAuth 2.0 that adds login: it tells the client who signed in. The next lesson covers it." },
  tls: { term: "TLS", definition: "The encryption that protects a connection between two programs. https:// addresses use it." },
}

const levels: LevelMeta[] = [
  {
    id: "idea", title: "The idea", promise: "Explain how an app can act for you without ever holding your password, and name the four parties.", minutes: 12,
    learned: [
      "Giving an app your password gives it everything, with no way to take it back later",
      "OAuth 2.0 swaps the password for a limited token that the owner approves",
      "Four roles: resource owner, client, authorization server, resource server",
      "OAuth is authorization, not login: it says what printshop may do, not who alice is",
    ],
    review: [
      { id: "idea-1", question: "At the end of the flow, what does printshop.example hold?", options: ["Alice's password", "An access token limited to photos:read", "Alice's session cookie for example.com"], answer: 1, why: "printshop gets a token that names one scope and expires. The password is typed only into example.com's own page." },
      { id: "idea-2", question: "What does OAuth 2.0 on its own tell the photo server?", options: ["Who alice is", "What printshop may do for the person who approved it", "That alice's password is correct"], answer: 1, why: "A token says what the holder is allowed to do. It does not say who alice is. OpenID Connect, the next lesson, adds that." },
      { id: "idea-3", question: "Which party shows alice the screen that asks \"Allow printshop to read your photos?\"", options: ["printshop.example", "The authorization server", "The photo API"], answer: 1, why: "The authorization server owns the sign-in and the consent. If the app showed it, alice could not tell a real request from a fake." },
    ],
  },
  {
    id: "how", title: "How it works", promise: "Follow the authorization code flow step by step and say what state, the redirect check and PKCE each stop.", minutes: 13,
    learned: [
      "Request, consent, code in the redirect, then a direct swap of the code for a token",
      "state ties the callback to the session that started it; the redirect URI must match exactly",
      "PKCE: the client keeps a verifier and sends only its SHA-256 fingerprint, so a copied code is useless",
      "Today: code with PKCE, client credentials, device grant. Implicit and password grants are out",
      "A mobile or single-page app cannot keep a secret, so it relies on PKCE",
    ],
    review: [
      { id: "how-1", question: "A thief copies the code from alice's address bar. Why can he not get a token with it?", options: ["The code is encrypted", "The token request also needs the verifier, which only printshop holds", "The code stops working after one second"], answer: 1, why: "The authorization server stored the challenge with the code. Only whoever made the verifier can present something that hashes to it." },
      { id: "how-2", question: "A callback reaches printshop with a state that is not the one printshop sent. What should it do?", options: ["Exchange the code anyway", "Refuse: this session did not start that sign-in", "Ask alice to type her password"], answer: 1, why: "A state that does not match means the callback was not started by this session. It may be an attacker's code planted in alice's browser." },
      { id: "how-3", question: "Why can a mobile app not keep a client secret?", options: ["The app's files are given to every user, and any user can read them", "Phones cannot use TLS", "OAuth forbids secrets"], answer: 0, why: "A secret inside software that is handed out is shared with everyone who has it. Such a client is public and uses PKCE instead of a secret." },
      { id: "how-4", question: "Which grant is made for a TV with no keyboard?", options: ["Implicit", "Device authorization (RFC 8628)", "Password"], answer: 1, why: "The TV shows a short code and an address. Alice approves on her phone, and the TV polls until it is done." },
    ],
  },
  {
    id: "build", title: "Build it", promise: "Write the PKCE challenge, the authorization URL and the server's checks on a code.", minutes: 14,
    learned: [
      "base64url: three changes from base64 (- for +, _ for /, no =)",
      "code_challenge = BASE64URL(SHA256(verifier)), checked against the RFC 7636 Appendix B example",
      "Every value in the authorization URL is percent-encoded",
      "The server ties a code to client, redirect URI and challenge, and accepts it once",
    ],
    review: [
      { id: "build-1", question: "32 random bytes are written as base64url without padding. How many characters is the verifier?", options: ["32", "43", "44"], answer: 1, why: "Ten groups of 3 bytes make 40 characters, and the last 2 bytes make 3 more. That is 43, the shortest verifier RFC 7636 allows." },
      { id: "build-2", question: "A verifier is 42 characters long and its hash matches the stored challenge. What should the server do?", options: ["Accept it", "Refuse it: the length is checked first", "Accept it and write a log line"], answer: 1, why: "Fewer than 43 characters is too little randomness to be a secret. The shape check comes before the hash comparison." },
      { id: "build-3", question: "Why does the listing mark a code used only after every check has passed?", options: ["So that a thief's wrong guess does not burn alice's own code", "Because RFC 7636 requires it", "To use less memory"], answer: 0, why: "If any failed attempt burned the code, anyone who copied it could make alice's sign-in fail by sending one bad request. The cost is that a thief may keep guessing, which a 256-bit verifier and a rate limit make hopeless." },
    ],
  },
  {
    id: "expert", title: "Use it and break it", promise: "Pick a maintained library, know which attack each defence stops, and answer interview questions.", minutes: 14,
    learned: [
      "Use a maintained client library per language and let it make the verifier, state and challenge",
      "Each defence stops its own attack, and PKCE does not help against a link the attacker built himself",
      "What the library does not do: register exact redirect URIs, keep the secret out of the page, store tokens safely",
      "Where OAuth 2.1 stands in December 2026: still a draft",
    ],
    review: [
      { id: "expert-1", question: "Which attack is not stopped by PKCE if the server matches redirect URIs loosely?", options: ["A code copied from alice's history", "A link the attacker built himself, with his own verifier and his own redirect address", "A forged callback carrying the attacker's code"], answer: 1, why: "The attacker holds his own verifier, so PKCE has nothing to refuse. Only the exact redirect check stops it. The lab shows this." },
      { id: "expert-2", question: "In the lab, the state check is off and PKCE is on. What stops a forged callback?", options: ["Nothing", "PKCE: the attacker's code is tied to his challenge, not to alice's verifier", "The exact redirect match"], answer: 1, why: "The code belongs to a flow the attacker started, with his challenge. Alice's client presents its own verifier and the hash differs. RFC 9700 notes this side effect of PKCE." },
      { id: "expert-3", question: "What is the client credentials grant for?", options: ["A person signing in on a TV", "One server calling another with no person involved", "A mobile app that keeps a secret"], answer: 1, why: "There is no resource owner to ask. The client proves who it is and gets a token for itself. RFC 6749 says only confidential clients may use it." },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 6749: The OAuth 2.0 Authorization Framework", href: "https://www.rfc-editor.org/rfc/rfc6749", note: "The core standard: roles, the authorization code and client credentials grants, scopes" },
  { title: "RFC 7636: Proof Key for Code Exchange by OAuth Public Clients", href: "https://www.rfc-editor.org/rfc/rfc7636", note: "PKCE. Appendix B is the example this lesson is checked against" },
  { title: "RFC 9700: Best Current Practice for OAuth 2.0 Security (January 2025)", href: "https://www.rfc-editor.org/rfc/rfc9700", note: "What to do today: exact redirect matching, PKCE, no implicit or password grant" },
  { title: "RFC 8628: OAuth 2.0 Device Authorization Grant", href: "https://www.rfc-editor.org/rfc/rfc8628", note: "Sign-in for TVs and other devices without a keyboard" },
  { title: "draft-ietf-oauth-v2-1-18: The OAuth 2.1 Authorization Framework (11 December 2026)", href: "https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/", note: "Still an Internet-Draft, not an RFC" },
]

export const meta: LessonMeta = {
  langs,
  code: ["pkce", "flow"],
  exercises: ["base64url", "code-challenge", "auth-url", "redirect-ok", "verifier-ok", "redeem-code"],
  levels,
  glossary,
  references,
}
