import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  sso: { term: "single sign-on", definition: "Signing in once, at one place, and being let in to many apps. At a company, the one place is the identity provider." },
  saml: { term: "SAML", definition: "Security Assertion Markup Language, version 2.0 (2005). A standard in which an identity provider sends an app a signed XML document, an assertion, that says who signed in." },
  idp: { term: "identity provider", definition: "The server that signs people in and vouches for them. In this lesson: login.example.com. Often shortened to IdP." },
  sp: { term: "service provider", definition: "An app that lets people in on the word of an identity provider. In this lesson: app.example.com. Often shortened to SP." },
  assertion: { term: "assertion", definition: "The signed statement the identity provider makes about one sign-in: who, for which app, from when to when, and which request it answers." },
  xml: { term: "XML", definition: "A text format in which data sits in nested elements written between tags, such as <Audience>…</Audience>. An element can have attributes, written as name=\"value\". SAML documents are XML. This lesson shows a simpler one-line-per-element model of them." },
  entityid: { term: "entity ID", definition: "The name an identity provider or app gives itself in SAML, usually a URL. It does not have to be a page that exists." },
  acs: { term: "ACS URL", definition: "Assertion consumer service: the address on the app where the identity provider's response must be posted." },
  authnrequest: { term: "AuthnRequest", definition: "The message with which an app asks the identity provider to sign someone in. It has an ID, which the answer must repeat in InResponseTo." },
  relaystate: { term: "RelayState", definition: "A short value that travels with the request and comes back with the response, usually saying where to send the user afterwards. It is not protected, so treat it as input from the user." },
  binding: { term: "binding", definition: "How a SAML message travels. HTTP-Redirect puts it in the URL (for requests). HTTP-POST puts it in a form field (for responses). Either way it goes through the user's browser." },
  nameid: { term: "NameID", definition: "The element in the assertion that names the person, such as alice@example.com." },
  metadata: { term: "metadata", definition: "An XML file each side publishes once: its entity ID, its addresses and its public certificate. The other side loads it when setting up." },
  xmldsig: { term: "XML signature", definition: "The standard way to sign part of an XML document (XML-DSig). A Signature element names the signed element by its ID, holds a digest of it, and signs that." },
  digest: { term: "digest", definition: "A fixed-size fingerprint of some text, made with a hash function (here SHA-256). Change one character and the digest is completely different." },
  c14n: { term: "canonicalization", definition: "Writing a piece of XML in one fixed way (attribute order, spacing, quotes), so that two equal documents give the same bytes and the same digest." },
  enveloped: { term: "enveloped signature", definition: "A signature placed inside the element it signs. It is left out when the digest is made, because it cannot cover itself." },
  xsw: { term: "signature wrapping", definition: "An attack that keeps a genuine signed element in the document but moves it, and puts a made-up element where the app will read. The check and the app look at different elements. Often shortened to XSW." },
  audience: { term: "audience", definition: "The app an assertion is written for, named by its entity ID. An app must refuse an assertion made for another app." },
  recipient: { term: "Recipient", definition: "The address an assertion may be delivered to. It must equal the ACS URL the response arrived at." },
  inresponseto: { term: "InResponseTo", definition: "The ID of the AuthnRequest this response answers. It ties the response to a login the app started." },
  replay: { term: "replay", definition: "Sending a genuine, already-used message again. The app stops it by remembering the assertion IDs it has accepted until they expire." },
  skew: { term: "clock skew", definition: "The difference between two computers' clocks. Time checks allow a little slack, here 30 seconds." },
  scim: { term: "SCIM", definition: "System for Cross-domain Identity Management (RFC 7643 and 7644): a JSON-over-HTTP way for an identity provider to create, change and switch off user accounts in an app." },
  oidc: { term: "OpenID Connect", definition: "A sign-in layer on OAuth 2.0 that sends a signed JSON Web Token instead of a signed XML document." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what enterprise single sign-on is and what an assertion says.",
    minutes: 12,
    learned: [
      "At a company one identity provider signs people in, and many apps trust it.",
      "The app never sees the password: it gets a signed assertion through Alice's browser.",
      "The app believes the assertion only after a list of checks, and each check stops something the others miss.",
    ],
    review: [
      { id: "i1", question: "Alice's browser carries the assertion from the identity provider to the app. Why can the app still trust it?", options: ["The browser is trusted software", "The identity provider signed it and the app can check the signature", "It travels over HTTPS, so nobody can change it"], answer: 1, why: "The browser is under the user's control and can change anything it carries. The signature is what makes a change visible. HTTPS protects the trip, but the document passes through the user's own browser, which could edit it." },
      { id: "i2", question: "A genuine assertion that the company login made for the wiki is posted to app.example.com. Which check refuses it?", options: ["The signature: it is for someone else", "The audience: it names another app", "The time window"], answer: 1, why: "The signature is valid, because the identity provider did sign it. The audience says who it was written for, and that is not this app." },
      { id: "i3", question: "In the lab you change the name inside a signed assertion. What happens?", options: ["The app signs in the new name", "The signature check fails", "Only the audience check fails"], answer: 1, why: "The signature covers the exact text of the assertion. One changed character gives a different digest, so the check stops there." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a login in both directions and name what each check protects.",
    minutes: 14,
    learned: [
      "SP-initiated: the app sends an AuthnRequest and remembers its ID. IdP-initiated: no request, so nothing ties the response to this browser.",
      "The signature covers one element, found by its ID. The app must read that element and no other.",
      "Wrapping works because the check and the app can look at different elements.",
      "Audience, Recipient, InResponseTo, time and a list of used IDs each close a different door.",
    ],
    review: [
      { id: "h1", question: "Why is an IdP-initiated login riskier than an SP-initiated one?", options: ["It uses a weaker signature", "There is no request, so nothing ties the response to this browser", "It does not use a browser"], answer: 1, why: "In SP-initiated login the app remembers the request ID for this browser, so a genuine assertion pushed into another browser is refused. With no request there is nothing to compare, so the other checks have to carry more." },
      { id: "h2", question: "A document holds two assertions. The signature covers the second. What must the app read?", options: ["The first, because it comes first", "The second, the one the signature covers", "Both, and keep the better one"], answer: 1, why: "Only the covered element is vouched for. Reading anything else is exactly what wrapping relies on. Better still, refuse a document that has two assertions." },
      { id: "h3", question: "A captured response is posted a second time, within its lifetime, and the app started that login. What stops it first?", options: ["Nothing: it is genuine", "The request was answered once and is forgotten, so InResponseTo no longer matches", "The signature fails the second time"], answer: 1, why: "Forgetting an answered request already refuses the copy. The list of used assertion IDs matters for IdP-initiated logins, which have no request to forget." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the checks and a verifier that runs them in order.",
    minutes: 14,
    learned: [
      "Canonical text, digest and a signature over the digest make a signed element.",
      "A lookup by ID must find exactly one element.",
      "Time windows have slack, NotOnOrAfter is exclusive, and every restriction on audience must allow you.",
      "The checks run in a fixed order and stop at the first failure.",
    ],
    review: [
      { id: "b1", question: "Why does canonical text count the indent from the signed element itself?", options: ["To save space", "So moving the element deeper does not change its digest", "So the signature can be shorter"], answer: 1, why: "A signed element must verify wherever it sits in a document. That is useful, and also why a moved, genuine element still verifies in a wrapping attack. The defence is to check where it sits." },
      { id: "b2", question: "NotOnOrAfter is 1700000240 and the app's slack is 30 seconds. At which time does the assertion first stop passing?", options: ["1700000240", "1700000270", "1700000300"], answer: 1, why: "The check refuses when now minus the slack reaches NotOnOrAfter. 1700000270 minus 30 is 1700000240, which is not before it." },
      { id: "b3", question: "Why remember an assertion ID only until its time has passed?", options: ["Older IDs cannot be replayed anyway, because the time check refuses them", "IDs are reused after a while", "To make the list sorted"], answer: 0, why: "An expired assertion fails the time check on its own, so its ID need not be kept. Forgetting it keeps the list small." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Use a maintained library, read a library advisory, and choose between SAML and OpenID Connect.",
    minutes: 14,
    learned: [
      "Use a maintained SAML library, keep it updated, and still test it with forged documents.",
      "Switch off IdP-initiated logins unless you need them, and fix where RelayState may lead.",
      "SAML only logs people in. SCIM creates and removes their accounts, and a removed person's sessions must end too.",
      "New apps usually choose OpenID Connect. SAML stays where a customer's identity provider requires it.",
    ],
    review: [
      { id: "e1", question: "An employee leaves. The company removes her from the identity provider. Alice's session at the app is still open. What does SAML alone do about it?", options: ["Ends the session at once", "Nothing: SAML only handled the login", "Deletes her account"], answer: 1, why: "SAML carries a statement at login time. Ending sessions and accounts needs a short session lifetime, SCIM deprovisioning or a logout message." },
      { id: "e2", question: "Which is the better use of a maintained library?", options: ["Trust it, because libraries are well tested", "Use it, keep it updated, and test it against forged documents", "Copy its signature check into your app"], answer: 1, why: "Signature code in SAML libraries has had serious bypasses, so updating matters, and your own tests catch a misconfiguration the library cannot." },
      { id: "e3", question: "A new web app has only its own users plus a few company customers who each insist on their own identity provider. What fits best?", options: ["SAML for everyone", "OpenID Connect for your own users, and SAML where a customer requires it", "Neither: use passwords"], answer: 1, why: "OpenID Connect is easier for apps and mobile clients. Many enterprise customers can only offer SAML, so supporting it where asked is normal." },
    ],
  },
]

const references: Reference[] = [
  { title: "OASIS: Profiles for SAML 2.0 (section 4.1, Web Browser SSO)", href: "https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf", note: "The processing rules for Recipient, NotOnOrAfter, InResponseTo, replay and unsolicited responses." },
  { title: "OASIS: Assertions and Protocols for SAML 2.0 (core), sections 2.5 and 5", href: "https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf", note: "Conditions, AudienceRestriction and the use of enveloped XML signatures." },
  { title: "OASIS: Bindings for SAML 2.0", href: "https://docs.oasis-open.org/security/saml/v2.0/saml-bindings-2.0-os.pdf", note: "HTTP-Redirect with DEFLATE, HTTP-POST, and the 80-byte limit on RelayState." },
  { title: "Somorovsky and others: On Breaking SAML: Be Whoever You Want to Be (USENIX Security 2012)", href: "https://www.usenix.org/conference/usenixsecurity12/technical-sessions/presentation/somorovsky", note: "Signature wrapping found in 11 of 14 SAML frameworks." },
  { title: "OWASP SAML Security Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html", note: "Practical rules for validation, replay and IdP-initiated logins." },
  { title: "RFC 7644: SCIM protocol", href: "https://www.rfc-editor.org/rfc/rfc7644", note: "With RFC 7643, the schema." },
]

export const meta: LessonMeta = { langs, code: ["saml-verify", "saml-attacks"], exercises: ["find-by-id", "canonical", "time-window", "audience-ok", "reply-check", "replay-check"], levels, glossary, references }
