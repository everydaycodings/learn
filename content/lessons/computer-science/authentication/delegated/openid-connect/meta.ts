import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  oidc: { term: "OpenID Connect", definition: "A thin layer on top of OAuth 2.0 that lets an app learn who just signed in at a provider. It adds the openid scope, the ID token, the UserInfo endpoint and a set of standard claims. Often shortened to OIDC." },
  rp: { term: "relying party", definition: "The app that relies on a provider to say who the user is. In this lesson: printshop.example. In OAuth the same app is called the client." },
  op: { term: "OpenID provider", definition: "The server that signs the user in and issues the ID token. In this lesson: example.com. Also called the identity provider." },
  idtoken: { term: "ID token", definition: "A signed JSON Web Token that the provider gives the app after a sign-in. It states who signed in (iss and sub), for which app (aud), when, and in answer to which request (nonce)." },
  accesstoken: { term: "access token", definition: "In OAuth 2.0, a token that lets an app call an API for a user. It says what the app may do. It is not a statement about who is present." },
  claim: { term: "claim", definition: "One named fact inside a token, such as iss, sub or exp. The token is a JSON object, and each claim is one key and its value." },
  iss: { term: "iss", definition: "The issuer: the address of the provider that made the token, such as https://accounts.example.com. The app compares it, letter for letter, with the provider it asked." },
  sub: { term: "sub", definition: "The subject: the provider's own, never reused id for the person, such as 248289761001. It is only unique inside one issuer." },
  aud: { term: "aud", definition: "The audience: who the token is for. For an ID token it must be the app's own client id, and nothing else." },
  azp: { term: "azp", definition: "Authorized party: the client the token was issued to. Usually missing. When it is there it must be the app's own client id." },
  exp: { term: "exp", definition: "Expiry: the first second at which the token is no longer good, in seconds since 1 January 1970." },
  iat: { term: "iat", definition: "Issued at: when the provider made the token, in seconds since 1 January 1970." },
  authtime: { term: "auth_time", definition: "When the user last proved who they are to the provider, for example by typing a password. It can be much older than iat if she was already signed in." },
  nonce: { term: "nonce", definition: "A random value the app makes up before it sends the user away, keeps in her session, and finds again inside the ID token. A token with another nonce was made for another sign-in. A real nonce is random and too long to guess (16 random bytes is plenty); the one in this lesson is a short stand-in." },
  scope: { term: "scope", definition: "A word in the sign-in request that says what the app asks for. The word openid turns an OAuth request into an OpenID Connect one." },
  userinfo: { term: "UserInfo endpoint", definition: "An address at the provider where the app, holding an access token, can ask for facts about the user: name, email and so on. The ID token is for who; UserInfo is for more details." },
  jwks: { term: "JWKS", definition: "JSON Web Key Set: the list of public keys a provider publishes at one address (its jwks_uri). Each key has a kid." },
  kid: { term: "kid", definition: "Key id: a short name for one key in the JWKS. The token's header says which key signed it, so the app knows which to try." },
  discovery: { term: "discovery", definition: "The provider publishes a JSON document at its issuer address plus /.well-known/openid-configuration. It lists the endpoints and the jwks_uri, so an app needs only the issuer address to start." },
  rotation: { term: "key rotation", definition: "Replacing the signing key from time to time. The new key is published next to the old one first, then used, and the old one is removed once the tokens it signed have expired." },
  leeway: { term: "leeway", definition: "A few seconds of slack added to time checks, because two computers' clocks never agree exactly. This lesson uses 30 seconds." },
  pkce: { term: "PKCE", definition: "Proof Key for Code Exchange. The app invents a secret, sends only its hash with the sign-in request, and shows the secret itself when swapping the code for tokens, so a stolen code is useless." },
  saml: { term: "SAML", definition: "An older sign-in standard that sends signed XML documents instead of JSON tokens. It is common in company single sign-on." },
  sso: { term: "single sign-on", definition: "Signing in once, at one provider, and being signed in to many apps. OpenID Connect and SAML are both ways to do it." },
  alg: { term: "alg", definition: "The header field that names the signing algorithm. A token must never be allowed to choose it: the app decides." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why OAuth alone is not a login, and what the ID token adds.",
    minutes: 12,
    learned: [
      "An access token says what an app may do. An ID token says who signed in, for which app, and when.",
      "An ID token is a signed note with claims: iss, sub, aud, exp and nonce.",
      "Printshop believes the note only after a list of checks, and each check stops a different mistake.",
    ],
    review: [
      { id: "i1", question: "Printshop holds a valid access token for alice's photos at example.com. Is that enough to sign her in to printshop?", options: ["Yes: only alice can have it", "No: it says what printshop may do, not who is present", "Yes, if it has not expired"], answer: 1, why: "An access token is a key to a door. It names no person and no app it was made for, so it cannot be the proof of who signed in. The ID token is the part made for that." },
      { id: "i2", question: "Which claim says whose token this is, in a form that is never reused for someone else at the same provider?", options: ["email", "sub", "aud"], answer: 1, why: "sub is the provider's own id for the person and is never reassigned. An email can be changed and later given to someone else. aud says which app the token is for." },
      { id: "i3", question: "In the lab, you keep example.com's old signature and change sub. What happens?", options: ["Printshop signs in the new person", "The signature check fails", "Only the expiry check fails"], answer: 1, why: "The signature covers the exact claims. Change one character and it no longer fits, so the check stops there, before anything else is believed." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a sign-in, and say what each validation step is for.",
    minutes: 13,
    learned: [
      "The flow: state and nonce stored, redirect, code, token exchange, validation, then printshop's own session.",
      "The checks run in a fixed order, and the signature comes before any claim is believed.",
      "Discovery and the JWKS give the app its keys, and a kid it does not know means one refetch, not trust.",
      "Match accounts on iss plus sub, never on an email.",
    ],
    review: [
      { id: "h1", question: "Why does printshop store a nonce in alice's session before sending her away?", options: ["So example.com can find her account", "So a token made for an earlier sign-in is refused", "So the token is smaller"], answer: 1, why: "Only the sign-in that printshop started has that nonce in its token. A genuine token from an earlier sign-in carries an old one, and the comparison fails." },
      { id: "h2", question: "A token's header says alg: none and its signature is empty. What should a relying party do?", options: ["Accept it: the provider chose not to sign", "Refuse it: the app decides the algorithm, and it only accepts the one it expects", "Look up the key and check anyway"], answer: 1, why: "If the token picks its own checks, an attacker picks none. The app is configured with the algorithm and refuses anything else." },
      { id: "h3", question: "A token arrives with a kid that is not in printshop's cached key set. What is the safe response?", options: ["Reject it forever", "Fetch the provider's key set again once, then check again", "Skip the signature check this time"], answer: 1, why: "The provider may have rotated its keys. One refetch, rate-limited, lets a real new key in. If the kid is still unknown after that, the token is refused." },
      { id: "h4", question: "Which key is safe to find an existing account by?", options: ["The email in the token", "iss plus sub", "The name in the token"], answer: 1, why: "An email can be typed by whoever runs a weak provider, and emails get recycled. The pair of issuer and sub names one person at one provider." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the validator that checks a real ES256 signature and every claim, in order.",
    minutes: 13,
    learned: [
      "How to read a token without trusting it, and how to check an ES256 signature against a key from the JWKS.",
      "Each claim check on its own: audience, time, nonce, and the key for an account.",
      "One validator in five languages that gives the same answer for eleven different tokens.",
    ],
    review: [
      { id: "b1", question: "In your validator, which check must run before iss, aud and exp are read as true?", options: ["The nonce check", "The signature check", "The email check"], answer: 1, why: "Until the signature is verified, anyone could have written the claims. Reading them to decide anything earlier is believing an unsigned note." },
      { id: "b2", question: "The token has exp 1700000600, the leeway is 30 seconds and the time is 1700000630. Is it accepted?", options: ["Yes", "No: it is the first second it is refused", "Only if iat is recent"], answer: 1, why: "exp is the first second at which the token is no longer good, and the leeway moves that to exp + 30 = 1700000630. At that second it is already refused." },
      { id: "b3", question: "A session stored no nonce (null) and the token has none either. What should the nonce check return?", options: ["True: nothing differs", "False: nothing stored means nothing can match", "It depends on the provider"], answer: 1, why: "Absent equals absent is the classic bug: a token made without a nonce would be accepted for any sign-in." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Run a whole sign-in with key rotation, watch four attacks fail, and choose a library.",
    minutes: 12,
    learned: [
      "A whole login in one process: discovery, JWKS, rotation, state, nonce, validation and account matching.",
      "Which attack each skipped check lets in, and how the email trap takes over an account.",
      "Which maintained libraries do the checks, and what each still leaves to your code.",
    ],
    review: [
      { id: "e1", question: "Mallory has an account at a provider that lets him type any email. Printshop matches accounts on email. What does he get?", options: ["Nothing: his token is not signed by example.com", "Alice's account, with a perfectly valid token", "A new account"], answer: 1, why: "His token is genuine, from a provider printshop trusts, and says alice's address. Matching on email opens alice's account. Matching on iss + sub gives him a new one." },
      { id: "e2", question: "An old genuine token is sent to printshop in a new sign-in. Which check refuses it?", options: ["Signature", "Nonce", "iss"], answer: 1, why: "Signature, iss and aud all pass: the token is real and for printshop. Only the nonce differs, because the old token carries the value of the earlier sign-in." },
      { id: "e3", question: "A library's verifier checks signature, issuer, audience and expiry, but its documentation says the caller must check the nonce. What do you do?", options: ["Nothing: the library is certified", "Compare the nonce yourself, with the one in the session", "Remove the nonce from the request"], answer: 1, why: "go-oidc, for example, leaves the nonce to the caller. A check nobody runs protects nobody, so write it and test it with a replayed token." },
    ],
  },
]

const references: Reference[] = [
  { title: "OpenID Connect Core 1.0", href: "https://openid.net/specs/openid-connect-core-1_0.html", note: "Sections 2 (ID token) and 3.1.3.7 (ID token validation) are the checklist this lesson follows." },
  { title: "OpenID Connect Discovery 1.0", href: "https://openid.net/specs/openid-connect-discovery-1_0.html", note: "The well-known address, the provider metadata and the issuer matching rule." },
  { title: "OpenID Connect RP-Initiated Logout 1.0", href: "https://openid.net/specs/openid-connect-rpinitiated-1_0.html", note: "id_token_hint, post_logout_redirect_uri and end_session_endpoint." },
  { title: "OpenID Connect Back-Channel Logout 1.0", href: "https://openid.net/specs/openid-connect-backchannel-1_0.html", note: "The logout token and what a relying party must check." },
  { title: "Certified OpenID implementations for developers", href: "https://openid.net/certified-open-id-developer-tools/", note: "The OpenID Foundation's list of certified libraries." },
]

export const meta: LessonMeta = {
  langs,
  code: ["idtoken", "oidc-login"],
  exercises: ["read-claims", "account-key", "audience-ok", "time-ok", "nonce-ok", "validate"],
  levels,
  glossary,
  references,
}
