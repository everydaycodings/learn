import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  api: { term: "API", definition: "Application programming interface: here, a server that other programs call over the web to read or change data, such as api.example.com." },
  token: { term: "Token", definition: "A string that a server hands out after sign-in and accepts later in place of a password." },
  bearer: { term: "Bearer token", definition: "A token that works for whoever bears (holds) it. The server checks the token, not the sender. Defined in RFC 6750." },
  header: { term: "Authorization header", definition: "A line the client adds to a web request, such as Authorization: Bearer abc. It carries the credentials for that one request." },
  tls: { term: "TLS", definition: "Transport Layer Security: the encryption behind https. A bearer token must only ever travel over it, or anyone on the network can read it." },
  opaque: { term: "Opaque token", definition: "A random string that means nothing by itself. The server looks it up in its own table to find who it belongs to." },
  selfcontained: { term: "Self-contained token", definition: "A token that carries its own facts (who, scope, expiry) and a signature, so a server can check it without a lookup. A JWT is one." },
  jwt: { term: "JWT", definition: "JSON Web Token: three parts joined by dots, a header, a payload of claims and a signature. The tokens-and-jwt lesson builds one." },
  claim: { term: "Claim", definition: "One named fact inside a token, such as sub (who it is about), aud (who it is for) or exp (when it stops)." },
  exp: { term: "exp (expiry)", definition: "The claim holding the first second, counted in Unix time, at which the token no longer works. Unix time counts seconds since 1 January 1970." },
  aud: { term: "aud (audience)", definition: "The claim naming which service a token is for. A service must refuse a token whose audience is not itself." },
  scope: { term: "Scope", definition: "What a token may do, such as read or write. A server should give a token the least it needs." },
  hmac: { term: "HMAC", definition: "A short value made from a message and a secret key, so only a holder of the key can make the right one. HS256 means HMAC with SHA-256." },
  introspection: { term: "Introspection", definition: "RFC 7662: the API asks the sign-in server whether a token is active, and gets back a small JSON answer. It brings a lookup back for tokens the API cannot check alone." },
  revocation: { term: "Revocation", definition: "Cancelling a token before it expires, for example because the user signed out or a theft was found." },
  access: { term: "Access token", definition: "A short-lived token sent to the API on every request. If it leaks, it stops working soon." },
  refresh: { term: "Refresh token", definition: "A long-lived random value kept by the app and sent only to the sign-in server, to get a new access token without asking for the password again." },
  rotation: { term: "Rotation", definition: "Handing out a new refresh token every time one is used, and retiring the old one." },
  family: { term: "Token family", definition: "All the refresh tokens that came from one sign-in by rotating. They live and die together." },
  reuse: { term: "Reuse detection", definition: "Treating a retired refresh token that shows up again as proof of a copy, and revoking the whole family. RFC 9700 section 4.14 describes it." },
  senderconstrained: { term: "Sender-constrained token", definition: "A token tied to a key or certificate that only the real client has, so a copy alone is useless." },
  dpop: { term: "DPoP", definition: "Demonstrating Proof of Possession (RFC 9449): with each request the client sends a small signed proof made with its own private key. The token works only with a proof for that key." },
  mtls: { term: "Certificate-bound token", definition: "RFC 8705: the token carries a fingerprint of the client's TLS certificate, and the API checks that the connection uses that certificate." },
  xss: { term: "XSS", definition: "Cross-site scripting: an attacker gets their own script to run inside your page. Anything that page's scripts can read, the attacker's script can read too." },
  httponly: { term: "HttpOnly cookie", definition: "A cookie that page scripts cannot read. The browser still sends it with requests to the site." },
  bff: { term: "Backend for frontend", definition: "A server of your own that sits between the browser and the API, keeps the tokens, and gives the browser only a cookie." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a bearer token is, why there are two kinds, and why access tokens are short-lived.",
    minutes: 12,
    learned: [
      "A bearer token lets in whoever holds it, so it is a key that must stay secret",
      "It travels in the Authorization header, one request at a time",
      "A short life limits what a thief gets",
      "An access token is short-lived and a refresh token is long-lived, and they work as a pair",
    ],
    review: [
      { id: "q1", question: "A thief copies a valid access token 5 minutes after it was made (it lives 15 minutes). A minute later alice signs out. The API checks signatures and never looks anything up. How long does the thief keep access after the copy?", options: ["Nothing: signing out ends it", "10 minutes", "15 minutes"], answer: 1, why: "Signing out cannot reach a token that the server verifies without a lookup. It stops at its expiry: 15 minutes minus the 5 already gone is 10 minutes." },
      { id: "q2", question: "What does a server learn when a request arrives with a valid bearer token?", options: ["That the sender is alice", "That the sender holds a token the server issued for alice", "That alice's device sent it"], answer: 1, why: "The server checks the token, not the sender. A copy works exactly like the original." },
      { id: "q3", question: "Why is a short life a good defence even though the token can still be copied?", options: ["It makes the token impossible to copy", "It ends the thief's access soon without alice doing anything", "It makes the signature stronger"], answer: 1, why: "A copy stays useful only until the token expires. The shorter the life, the smaller the window." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a request through every check, and a refresh through rotation and reuse detection.",
    minutes: 13,
    learned: [
      "The server checks scheme, algorithm, signature, expiry and audience, in that order",
      "Opaque tokens can be revoked at once but need a lookup; self-contained ones need no lookup but live until they expire",
      "Rotation retires each refresh token as it is used; reuse of a retired one revokes the whole family",
      "Rotation without reuse detection does not stop a thief who is quick",
    ],
    review: [
      { id: "q1", question: "A server uses rotation but no reuse detection. A thief uses alice's refresh token first, then alice uses her copy. What happens next?", options: ["Both are refused and the family is revoked", "alice is refused and the thief carries on", "The thief is refused and alice carries on"], answer: 1, why: "alice's token is already retired, so she is refused. Nothing tells the server it was copied, so the thief's newer token keeps working." },
      { id: "q2", question: "Which kind of access token can the server end at once when alice signs out?", options: ["Opaque", "Self-contained", "Both, equally"], answer: 0, why: "An opaque token is a row in the server's table: mark it revoked and the next lookup fails. A self-contained token is accepted by anyone with the key until it expires, unless a deny list brings back a lookup." },
      { id: "q3", question: "With reuse detection, why does the server revoke the whole family and not just the token that was reused?", options: ["It cannot tell which party presented the old token", "It is cheaper to delete more rows", "The old token is the only one that is dangerous"], answer: 0, why: "RFC 9700 says the server cannot tell the thief from the real client. Revoking the active token ends the thief's chain, and the real client signs in again." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the Authorization header parser, the signer, the verifier and the rotation decision yourself.",
    minutes: 14,
    learned: [
      "The header is Bearer, spaces, then token characters; the scheme name ignores case",
      "The signature covers the exact characters sent, and is checked before the payload is read",
      "exp is the first second the token no longer works, so now equal to exp is refused",
      "The client is told only invalid_token; the reason goes to the log",
    ],
    review: [
      { id: "q1", question: "A verifier reads the claims first and checks the signature last. What is wrong with that?", options: ["Nothing, the result is the same", "It trusts and parses text that an attacker may have written", "It is slower"], answer: 1, why: "Until the signature is checked, the payload is whatever the sender wrote. Parsing it first gives an attacker more code to attack and can leak which fields exist." },
      { id: "q2", question: "A token has exp 1700000900. At which clock reading is it refused?", options: ["1700000899", "1700000900", "1700000901 and later only"], answer: 1, why: "exp is the first second the token no longer works. 1700000899 still passes; 1700000900 is refused." },
      { id: "q3", question: "Why does the API answer 401 invalid_token for every failure and write the exact reason to its log?", options: ["So an attacker cannot tell which check failed", "Because HTTP has no other codes", "To save bandwidth"], answer: 0, why: "A detailed reason tells an attacker what to fix next. The operator still needs the detail, so it goes to the log." },
      { id: "q4", question: "The header says alg none and the token has no signature. A careless verifier lets it in because it trusts the token. What is the rule?", options: ["The server decides the algorithm, not the token", "Support none for testing only", "Check the signature if there is one"], answer: 0, why: "The server's key allows HS256 only. Anything else, including none, is refused before the signature step." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Run a refresh store, break it with a stolen token, and choose libraries, storage and sender-constraint for real systems.",
    minutes: 15,
    learned: [
      "Rotation plus reuse detection ends a thief's chain at the first reuse, but access tokens already issued live to their expiry",
      "Sender-constrained tokens (DPoP, certificate-bound) make a copy useless without the client's key",
      "In a browser, keep tokens on a backend for frontend and give the page a cookie, not in localStorage",
      "Use a maintained library to verify and refresh; keep your own code to the policy around it",
    ],
    review: [
      { id: "q1", question: "A thief copied alice's refresh token. With rotation and reuse detection on, the thief used it first and alice used hers an hour later. Which sentence is true?", options: ["The thief's access ended at once at the copy", "The thief's access ended when alice's reuse was seen, apart from access tokens already issued", "The thief keeps access for 30 days"], answer: 1, why: "The first reuse revokes the family. Access tokens already handed out still work until their expiry, up to 15 minutes here." },
      { id: "q2", question: "The refresh store is restored from last night's backup after a fault. What can go wrong?", options: ["Retired tokens are unused again, and revoked families are alive again", "Nothing: backups never hold tokens", "Access tokens become invalid"], answer: 0, why: "A backup is a copy of the old state. Revocations and retirements made after it are lost, so tokens that were dead work again. After a restore, revoke every family and make users sign in again." },
      { id: "q3", question: "What does DPoP add to a stolen access token?", options: ["Encryption of the token", "A signed proof from the client's private key on each request, which the thief cannot make", "A shorter expiry"], answer: 1, why: "The token is bound to the client's public key. A thief with only the token cannot sign a proof, so the API refuses the request." },
      { id: "q4", question: "A single-page app keeps its refresh token in localStorage. Which risk is the main one?", options: ["The token is too big", "Any script on the page, including an injected one, can read it and take it away", "Browsers delete it daily"], answer: 1, why: "localStorage is readable by every script on the page. A cross-site scripting bug turns into a copy of a long-lived token that works from anywhere." },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 6750: The OAuth 2.0 Authorization Framework: Bearer Token Usage", href: "https://www.rfc-editor.org/rfc/rfc6750", note: "The Authorization header grammar, the error codes, and the advice on short lifetimes and TLS." },
  { title: "RFC 9700: Best Current Practice for OAuth 2.0 Security", href: "https://www.rfc-editor.org/rfc/rfc9700", note: "Section 4.14 on refresh token rotation and replay detection; audience-restricted tokens." },
  { title: "RFC 10017: OAuth 2.0 for Browser-Based Applications", href: "https://www.rfc-editor.org/rfc/rfc10017", note: "Published August 2026 as BCP 212. The backend for frontend and where browsers keep tokens." },
  { title: "RFC 9449: OAuth 2.0 Demonstrating Proof of Possession (DPoP)", href: "https://www.rfc-editor.org/rfc/rfc9449", note: "Binding a token to a client key." },
  { title: "RFC 7662: OAuth 2.0 Token Introspection", href: "https://www.rfc-editor.org/rfc/rfc7662", note: "How an API asks the sign-in server whether a token is active." },
]

export const meta: LessonMeta = {
  langs,
  code: ["tokens", "refresh"],
  exercises: ["bearer-token", "sign-token", "check-claims", "verify-token", "rotate-decision"],
  levels,
  glossary,
  references,
}
