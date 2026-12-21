import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  publickey: { term: "Public key", definition: "The half of a key pair that is safe to share. It checks signatures but cannot make them." },
  signature: { term: "Digital signature", definition: "A number made from a message and a private key. Anyone with the matching public key can check it, and only the holder of the private key could have made it." },
  certificate: { term: "Certificate", definition: "A signed note that says: this public key belongs to this name. It lists the name, the key, who issued it, when it is valid and what it may be used for, and carries the issuer's signature." },
  ca: { term: "Certificate authority (CA)", definition: "An organisation that issues certificates. Browsers and operating systems decide which ones to trust." },
  root: { term: "Root certificate", definition: "A certificate that signs itself. It is trusted because a device ships with it, not because anyone vouches for it. Its private key is kept offline." },
  intermediate: { term: "Intermediate certificate", definition: "A CA certificate signed by a root (or by another intermediate). It does the daily signing so that the root key can stay offline." },
  leaf: { term: "Leaf certificate", definition: "The certificate at the end of the chain, issued to a site. It cannot issue other certificates." },
  truststore: { term: "Trust store", definition: "The list of root certificates a device already holds and believes. Every chain has to end in one of them." },
  san: { term: "Subject alternative name (SAN)", definition: "The part of a certificate that lists the names it covers, such as bank.example and www.bank.example. Browsers match the site name against this list, not against the common name (RFC 9525)." },
  wildcard: { term: "Wildcard name", definition: "A name such as *.bank.example. The star covers exactly one label, so it matches www.bank.example but not bank.example or a.b.bank.example." },
  label: { term: "Label", definition: "One piece of a domain name between the dots. www.bank.example has three labels: www, bank and example." },
  basic: { term: "Basic constraints", definition: "The part of a certificate that says whether its key may issue certificates (the CA flag) and how many CA certificates may follow it (the path length)." },
  pathlen: { term: "Path length", definition: "The most CA certificates allowed below this one in a chain. 0 means it may only issue leaf certificates." },
  csr: { term: "Certificate signing request (CSR)", definition: "A message that contains a public key and the names wanted, signed with the matching private key to show the sender holds it. It is what you send to a CA." },
  acme: { term: "ACME", definition: "The Automatic Certificate Management Environment (RFC 8555): the protocol a program uses to prove it controls a domain and fetch a certificate with no human steps." },
  x509: { term: "X.509", definition: "The standard format of the certificates used on the web, written in a binary encoding called DER and usually shown as PEM text between BEGIN CERTIFICATE and END CERTIFICATE lines." },
  revocation: { term: "Revocation", definition: "Cancelling a certificate before its end date, for example because its private key leaked." },
  crl: { term: "CRL", definition: "Certificate revocation list: a signed list of serial numbers of cancelled certificates, published by a CA." },
  ocsp: { term: "OCSP", definition: "Online Certificate Status Protocol: asking a CA's server whether one certificate is still good. The CA learns which sites you visit." },
  sct: { term: "Signed certificate timestamp (SCT)", definition: "A receipt from a Certificate Transparency log, promising that a certificate will appear in the log. Browsers look for it in the certificate." },
  merkle: { term: "Merkle tree", definition: "A tree of hashes in which every leaf is a record and the top hash stands for all of them. Add a record and the top hash changes; a short proof shows that one record is inside." },
  mtls: { term: "Mutual TLS (mTLS)", definition: "A secure connection where both sides show certificates, so the server also learns who the client is." },
}

const references: Reference[] = [
  { title: "RFC 5280: Internet X.509 Public Key Infrastructure Certificate and CRL Profile", href: "https://www.rfc-editor.org/rfc/rfc5280", note: "The format of certificates and the path validation rules. Section 4.2.1.9 defines the CA flag and the path length, section 6 the validation procedure." },
  { title: "RFC 9525: Service Identity in TLS", href: "https://www.rfc-editor.org/rfc/rfc9525", note: "How a client matches the name it wanted against a certificate. Section 6.3 is the wildcard rule used here. It replaced RFC 6125." },
  { title: "CA/Browser Forum Baseline Requirements for TLS server certificates", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/", note: "The rules public CAs follow. Its table of dates gives the 200, 100 and 47 day limits and when each starts." },
  { title: "Let's Encrypt: OCSP service has reached end of life (6 August 2025)", href: "https://letsencrypt.org/2025/08/06/ocsp-service-has-reached-end-of-life", note: "What happened to OCSP at one large CA, and why: privacy, and CRLs doing the job." },
  { title: "Chrome: Cultivating a robust and efficient quantum-safe HTTPS (27 February 2026)", href: "https://blog.google/security/cultivating-a-robust-and-efficient-quantum-safe-https/", note: "Chrome's plan for post-quantum certificates: Merkle Tree Certificates, not post-quantum signatures in ordinary X.509 chains." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say why a public key alone proves nothing, and how a signed note from an authority you already trust fixes that.",
    minutes: 12,
    learned: [
      "A signature proves that some key signed. It does not say whose key it is.",
      "A certificate is a note signed by an authority: this public key belongs to this name.",
      "You believe it because the authority's key was already on your device.",
      "Authorities sign for each other in a chain: root, intermediate, leaf.",
      "Change any field of a certificate and its signature stops fitting.",
    ],
    review: [
      {
        id: "whose-key",
        question: "A site sends you a public key and a valid signature made with it. What have you learned?",
        options: ["The site is who it says it is", "Whoever holds the matching private key made the signature, and nothing about who that is", "The key is safe", "The signature is old"],
        answer: 1,
        why: "A signature ties a message to a key. A stranger can make a key pair and sign anything, so you still need something that ties the key to a name.",
      },
      {
        id: "what-is-cert",
        question: "What is a certificate?",
        options: ["A secret key stored on a server", "A signed note saying this public key belongs to this name", "A password for a website", "An encrypted copy of a web page"],
        answer: 1,
        why: "It holds a name, a public key, dates and more, and carries the signature of the authority that issued it. Nothing in it is secret.",
      },
      {
        id: "why-believe",
        question: "Why does your browser believe the signature on a certificate?",
        options: ["The signature is long", "It can follow signatures up to an authority whose key the device already holds", "The site paid a fee", "The certificate is encrypted"],
        answer: 1,
        why: "Trust has to start somewhere. It starts at root certificates installed with the device, and each signature passes it one step down.",
      },
      {
        id: "edit-field",
        question: "An attacker changes the end date of a certificate and leaves everything else alone. Which check refuses it?",
        options: ["The name check", "The signature check: the signed text changed", "The trust store check", "None, a date is not protected"],
        answer: 1,
        why: "The signature covers every field. Changing one gives a different text, so the signature no longer fits.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a chain from the site to a trusted root and name every check a browser makes on the way.",
    minutes: 14,
    learned: [
      "A certificate holds subject, names, public key, issuer, dates, CA flag, path length and a signature.",
      "You get one by sending a signing request and proving you control the domain, today with ACME.",
      "Roots stay offline. Intermediates sign every day, so a leaked one can be replaced.",
      "A browser checks signature, dates, name, CA flag, path length and trust store.",
      "A wildcard covers exactly one label.",
      "A certificate is public. The server proves it holds the key by signing the handshake.",
    ],
    review: [
      {
        id: "wildcard-one",
        question: "Which of these does *.bank.example cover?",
        options: ["bank.example", "www.bank.example", "a.b.bank.example", "www.evil.example"],
        answer: 1,
        why: "The star stands for exactly one whole label. bank.example has none to give, and a.b.bank.example has two.",
      },
      {
        id: "root-offline",
        question: "Why do CAs sign with intermediates and keep the root offline?",
        options: ["Intermediates are faster", "A leaked intermediate can be replaced, but a leaked root would mean changing every device's trust store", "Roots cannot sign", "Browsers ignore roots"],
        answer: 1,
        why: "The root key signs rarely, so it can be locked away. The key that signs daily is at more risk, so it is the one that can be thrown away.",
      },
      {
        id: "public-cert",
        question: "A certificate is public, so anyone can copy the bank's. Why can they not pose as the bank?",
        options: ["The copy has a different date", "They lack the private key, so they cannot sign the handshake", "Browsers ban copies", "The signature is one use only"],
        answer: 1,
        why: "The certificate says whose key it is. The server still has to prove it holds that key by signing something fresh from the handshake.",
      },
      {
        id: "what-checked",
        question: "Which check asks whether the issuer is allowed to issue?",
        options: ["Dates", "The CA flag and path length", "The name", "The trust store"],
        answer: 1,
        why: "A valid signature from a key that was never meant to sign certificates is not enough. Basic constraints say who may.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the checks and a whole chain verifier from scratch, and run it on accepted and rejected cases.",
    minutes: 14,
    learned: [
      "Dates in year-month-day form compare as text, and both ends count.",
      "A name check compares labels, with a star only as the whole first label.",
      "A link is good when the issuer's name matches and the signature checks under its key.",
      "An issuer may issue when its CA flag is set and the path length allows the CAs below.",
      "A chain walk finds the root in the store, then checks every link and ends at trust.",
    ],
    review: [
      {
        id: "last-day",
        question: "A certificate is valid until 2027-03-10. Is it valid on 2027-03-10?",
        options: ["Yes: both ends count", "No: it ends the day before", "Only before noon", "Only if renewed"],
        answer: 0,
        why: "In this lesson both dates are inclusive. The day after is the first day it is refused.",
      },
      {
        id: "name-only",
        question: "A verifier checks that the issuer name matches but never checks the signature. What goes wrong?",
        options: ["Nothing", "Anyone can write any issuer name into a certificate they made", "Dates stop working", "The root is refused"],
        answer: 1,
        why: "A name is just text. Only the signature shows that the issuer's key was used.",
      },
      {
        id: "path-zero",
        question: "An issuing CA has path length 0. It signs a certificate for a second CA. Is that second CA accepted?",
        options: ["Yes, it is signed", "No: nothing may sit between the issuing CA and the leaf", "Only for a year", "Only if the root agrees"],
        answer: 1,
        why: "Path length 0 means the issuing CA can only sign leaf certificates.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Verify real X.509 certificates with a library, switch checks off to see what each one stops, and know the limits.",
    minutes: 15,
    learned: [
      "Use your platform's verifier. Give it a trust store, the name and the intermediates, and let it build the path.",
      "Leave out the CA-flag or path checks and a site owner can mint certificates for any name.",
      "Revocation has moved to CRLs, and certificates are getting short lives: 200 days now, 100 from March 2027, 47 from March 2029.",
      "Certificate Transparency makes wrong certificates visible, not impossible.",
      "A valid certificate says whose domain this is, not that the site is honest.",
    ],
    review: [
      {
        id: "skip-ca",
        question: "A verifier skips the CA-flag check. What can the owner of bank.example do?",
        options: ["Nothing", "Sign a certificate for any name with the bank's own key, if no other check stops it", "Revoke the root", "Change the date"],
        answer: 1,
        why: "The signature is genuine, because it was made with the key in the bank's certificate. Only the CA flag says that this key may not issue.",
      },
      {
        id: "lifetime",
        question: "What is the longest life of a public TLS certificate issued in December 2026?",
        options: ["398 days", "200 days", "100 days", "47 days"],
        answer: 1,
        why: "The 200 day limit started on 15 March 2026. 100 days starts on 15 March 2027 and 47 days on 15 March 2029.",
      },
      {
        id: "ct",
        question: "What does Certificate Transparency do?",
        options: ["It stops a CA from issuing a wrong certificate", "It puts every certificate in a public append-only log, so wrong ones can be noticed", "It encrypts certificates", "It replaces revocation"],
        answer: 1,
        why: "It detects. A CA can still issue a wrong certificate, but not secretly.",
      },
      {
        id: "not-honest",
        question: "A site has a valid certificate for its name. What does that not tell you?",
        options: ["That whoever runs it controls the domain", "That the connection is to the holder of the key", "That the site is honest or safe", "That the name matches"],
        answer: 2,
        why: "A certificate ties a key to a name. Criminals can get certificates for their own names too.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["chain", "x509"],
  exercises: ["valid-on", "host-match", "signed-by", "may-issue", "check-chain"],
  levels,
  glossary,
  references,
}
