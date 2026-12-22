import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  tls: { term: "TLS", definition: "Transport Layer Security: the protocol behind the padlock. It lets two programs agree on keys, check who the server is, and then lock everything they send. Version 1.3 is RFC 9846 (July 2026), which replaced RFC 8446." },
  dh: { term: "Diffie-Hellman key exchange", definition: "Two sides each make a private number, publish a public number made from it, and combine the other side's public number with their own private one. Both get the same secret, and a listener who saw only the public numbers cannot." },
  certificate: { term: "Certificate", definition: "A note signed by a certificate authority that says: this public key belongs to this name. The server sends it, and it is public." },
  transcript: { term: "Transcript", definition: "All the handshake messages so far, glued together in order. TLS keeps a running hash of it, and the keys and the Finished check depend on that hash." },
  hash: { term: "Hash", definition: "A function such as SHA-256 that turns any amount of data into 32 bytes, and gives a completely different result when the data changes even slightly." },
  clienthello: { term: "ClientHello", definition: "The first message: a random value, the lock methods the browser knows, the versions it speaks, and one or more key shares." },
  ciphersuite: { term: "Cipher suite", definition: "A name for a choice of lock method and hash. In TLS 1.3 it covers only how records are locked and which hash the key schedule uses, for example TLS_AES_128_GCM_SHA256." },
  keyshare: { term: "Key share", definition: "A public number for a key exchange, sent in a hello. It is made for one group, such as X25519, and the server answers with its own." },
  x25519: { term: "X25519", definition: "A key exchange on an elliptic curve (RFC 7748). Its public values are 32 bytes. It is the most common group in TLS 1.3." },
  serverhello: { term: "ServerHello", definition: "The server's answer: its choice of lock method and its key share. Everything after it is locked." },
  fs: { term: "Forward secrecy", definition: "If a long-term key leaks later, recorded sessions stay private, because their keys came from temporary numbers that were thrown away." },
  hybrid: { term: "X25519MLKEM768", definition: "A hybrid key exchange group defined in RFC 10024 (August 2026). Its key share holds an X25519 public number and an ML-KEM-768 public key, and its shared secret is the two secrets joined." },
  mlkem: { term: "ML-KEM", definition: "Module-Lattice-Based Key-Encapsulation Mechanism: a way to share a secret that is designed to resist quantum computers (NIST FIPS 203). ML-KEM-768 is the middle size." },
  encext: { term: "EncryptedExtensions", definition: "The first locked message from the server. It carries settings that must be sent but do not need to be readable on the wire." },
  certmsg: { term: "Certificate message", definition: "The server's certificate chain, sent locked in TLS 1.3." },
  certverify: { term: "CertificateVerify", definition: "A signature over the transcript hash, made with the private key of the certificate. It proves the sender holds that key and is part of this conversation." },
  finishedmsg: { term: "Finished", definition: "The last handshake message from each side: a keyed hash of the whole transcript. It shows both sides saw the same messages and hold the same keys." },
  hmac: { term: "HMAC", definition: "A keyed hash: a short value that only someone with the key can compute, so it proves the message was made by a holder of the key." },
  record: { term: "Record", definition: "The unit TLS sends: a 5-byte header and a locked body. The real type of the record is inside the locked part." },
  aead: { term: "Authenticated encryption (AEAD)", definition: "One operation that locks data and adds a tag. The tag fails to check if the data or the extra header covered by it was changed. AES-GCM and ChaCha20-Poly1305 are the ones in TLS 1.3." },
  nonce: { term: "Nonce", definition: "A number used once per key. TLS makes it from a fixed IV and the record number, XORed, so nothing extra travels." },
  hkdf: { term: "HKDF", definition: "HMAC-based Extract-and-Expand Key Derivation Function (RFC 5869). Extract mixes a secret into a salt. Expand turns one secret into as many separate keys as needed." },
  keyschedule: { term: "Key schedule", definition: "The fixed tree of HKDF calls that turns the shared secret and the transcript hash into every key of a TLS 1.3 connection." },
  trafficsecret: { term: "Traffic secret", definition: "A 32-byte value from which the key and IV of one direction are made. There is a pair for the handshake and a pair for application data." },
  psk: { term: "Pre-shared key (PSK)", definition: "A secret both sides already hold. In TLS 1.3 it is mostly made from a session ticket of an earlier connection, and lets the next one skip the certificate." },
  zerortt: { term: "0-RTT (early data)", definition: "Application data sent in the first flight of a resumed connection, before the handshake finishes. It saves a round trip but can be replayed and has no guaranteed forward secrecy." },
  replay: { term: "Replay", definition: "Recording a message and sending it again. If the server acts twice, a payment can be made twice." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what the lock icon promises and how one round trip makes it true.",
    minutes: 11,
    learned: [
      "The lock promises three things: the right site, no eavesdropping, no unnoticed change",
      "It does not say the site is honest, and it does not hide that you connected",
      "Two sides agree on a secret in public, the server proves who it is, and then everything is locked",
      "TLS 1.3 needs one round trip before the first request",
    ],
    review: [
      {
        id: "i1", question: "Which of these is NOT promised by the padlock?",
        options: ["Nobody on the way can read the traffic", "The site is run by an honest company", "A changed message is noticed", "You reached the site named in the address bar"],
        answer: 1, why: "The lock is about the connection. Any site can have a certificate for its own name.",
      },
      {
        id: "i2", question: "In the tamper lab, why does the receiver reject the changed record?",
        options: ["It is longer", "The lock carries a check value that no longer fits", "The header is missing", "The key has expired"],
        answer: 1, why: "The record ends in a tag made from the key and everything locked. Change one byte and the tag fails, so the connection is closed.",
      },
      {
        id: "i3", question: "Why is a certificate not enough to prove the server is genuine?",
        options: ["Certificates are secret", "Anyone can copy a public certificate, so the server must also prove it holds the private key", "Certificates expire too fast", "Certificates have no name in them"],
        answer: 1, why: "The certificate is public. A signature made fresh with the matching private key can only come from its holder.",
      },
    ],
  },
  {
    id: "how",
    title: "How the handshake works",
    promise: "Follow every handshake message and say what each protects.",
    minutes: 14,
    learned: [
      "Hellos carry key shares, and the shared secret is never sent",
      "CertificateVerify signs the transcript hash, so it fits one conversation only",
      "Finished is an HMAC over the transcript hash, so both sides know they saw the same messages",
      "Records are locked with AEAD and a nonce made from the IV and the record number",
      "X25519MLKEM768 is a hybrid group in RFC 10024, joining X25519 and ML-KEM-768",
    ],
    review: [
      {
        id: "h1", question: "What does the client's key share let the server do?",
        options: ["Read the client's password", "Work out the shared secret with its own private number", "Check the client's certificate", "Skip the Finished message"],
        answer: 1, why: "Each side combines the other's public number with its own private one and gets the same secret.",
      },
      {
        id: "h2", question: "Why does the hybrid group join an ML-KEM secret with an X25519 secret?",
        options: ["To make the key longer than 32 bytes", "So an attacker has to break both to learn the secret", "Because X25519 cannot be used alone in TLS", "To remove the certificate"],
        answer: 1, why: "X25519 is old and trusted but a quantum computer could break it. ML-KEM is new and meant to resist that. Joined, the secret holds if either one holds.",
      },
      {
        id: "h3", question: "Record 0 has the nonce equal to the IV. What is the nonce of record 1?",
        options: ["The IV with its last bit flipped (XOR 1)", "A new random value", "The IV with 1 added as a whole number", "The same IV"],
        answer: 0, why: "The record number, as 8 bytes, is XORed into the end of the IV.",
      },
      {
        id: "h4", question: "What stops an attacker from removing a strong cipher suite from the ClientHello?",
        options: ["The record layer", "The Finished messages, which cover the transcript including the hellos", "The certificate's dates", "Nothing"],
        answer: 1, why: "Each side hashes the hellos it saw. If they differ, the Finished values differ and the handshake ends.",
      },
    ],
  },
  {
    id: "build",
    title: "Build the key schedule",
    promise: "Write Expand-Label, Derive-Secret, the Handshake Secret, the record nonce and Finished, and match RFC 8448.",
    minutes: 15,
    learned: [
      "HkdfLabel puts \"tls13 \" in front of every label, and each text has a length byte",
      "Derive-Secret is Expand-Label over the hash of the transcript",
      "The shared secret enters at the Handshake Secret, and the second Extract takes zeros",
      "Finished uses a separate key made with the label \"finished\"",
      "Each key starts its record count at 0",
    ],
    review: [
      {
        id: "b1", question: "The listing's helper makes a key of at most 32 bytes with one HMAC call. Why does that work?",
        options: ["HKDF-Expand makes 32 bytes per HMAC call, so up to 32 bytes need only the first block", "HMAC only works for 32 bytes", "TLS never needs a longer key", "The counter byte is not needed"],
        answer: 0, why: "Expand makes blocks of 32 bytes, each ending in a counter byte. For 32 bytes or fewer only block 1 is needed.",
      },
      {
        id: "b2", question: "A label leaves out \"tls13 \". What happens?",
        options: ["The key is weaker", "The result is a valid-looking key that does not match the other side's, so the handshake fails", "Nothing, the prefix is optional", "The key is longer"],
        answer: 1, why: "Both sides must use the same bytes in the info string. Without the prefix the two keys differ and nothing opens.",
      },
      {
        id: "b3", question: "Which bytes go into the transcript hash?",
        options: ["The handshake messages with type and length, without record headers", "Every byte on the wire", "Only the hellos", "Only the certificate"],
        answer: 0, why: "RFC 9846 section 7.1: the handshake messages including type and length, not including record layer headers.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it in real code",
    promise: "Call a TLS library with checking on, and judge 0-RTT, downgrade protection and what was removed.",
    minutes: 15,
    learned: [
      "Real clients use a library and keep certificate and name checking switched on",
      "0-RTT data has no replay protection between connections and no guaranteed forward secrecy",
      "A TLS 1.3 server pushed down to 1.2 writes DOWNGRD in its random value, and a 1.3 client aborts",
      "TLS 1.3 removed static key exchange, non-AEAD ciphers, compression, renegotiation and SHA-1 signatures in CertificateVerify",
    ],
    review: [
      {
        id: "e1", question: "A test fails with a certificate error. What is the right fix?",
        options: ["Turn certificate checking off", "Trust the right certificate or use the right name", "Use an older TLS version", "Ignore the error in production only"],
        answer: 1, why: "Switching checks off removes the proof of who you are talking to, so the lock protects nothing against a person in the middle.",
      },
      {
        id: "e2", question: "Which request is fine to send as 0-RTT data?",
        options: ["POST /pay?to=alice&amount=100", "GET /balance, which only reads", "A password change", "Deleting an account"],
        answer: 1, why: "Early data can be replayed. A request that only reads can be repeated without harm.",
      },
      {
        id: "e3", question: "What does a TLS 1.3 client do when a server picks TLS 1.2 and its random value ends in DOWNGRD and 01?",
        options: ["Continues, since 1.2 is still allowed", "Aborts with an illegal_parameter alert", "Asks the user", "Retries with TLS 1.0"],
        answer: 1, why: "The marker means a TLS 1.3 server was pushed down, so the client treats it as an attack (RFC 9846 section 4.2.3).",
      },
      {
        id: "e4", question: "Why did TLS 1.3 remove static RSA key exchange?",
        options: ["It was too slow", "Stealing the server's key later opened every recorded session", "It used a short key", "It needed a certificate"],
        answer: 1, why: "The client locked the secret with the server's long-term key, so there was no forward secrecy.",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 9846: The Transport Layer Security (TLS) Protocol Version 1.3 (July 2026)", href: "https://www.rfc-editor.org/rfc/rfc9846", note: "The standard, replacing RFC 8446. Section 7.1 is the key schedule, 4.5 the authentication messages, 5.2 and 5.3 the records and nonces, 4.2.3 the downgrade marker, 2.3 and 8 early data." },
  { title: "RFC 8448: Example Handshake Traces for TLS 1.3", href: "https://www.rfc-editor.org/rfc/rfc8448", note: "Every byte and every secret of a real handshake. Section 3, the simple 1-RTT handshake, is the running example and the test of the code." },
  { title: "RFC 10024: Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3 (August 2026)", href: "https://www.rfc-editor.org/rfc/rfc10024", note: "Defines X25519MLKEM768 and two others. Section 4 gives the shares and the order of the shared secret." },
  { title: "Cloudflare: Post-quantum cryptography support", href: "https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-support/", note: "Which browser versions offer the hybrid key exchange by default: Chrome 131, Firefox 132 (desktop) and 145 (Android), Safari 26." },
]

export const meta: LessonMeta = {
  langs,
  code: ["tls-keys", "tls-client"],
  exercises: ["hkdf-label", "expand-label", "derive-secret", "handshake-secret", "record-nonce", "finished"],
  levels,
  glossary,
  references,
}
