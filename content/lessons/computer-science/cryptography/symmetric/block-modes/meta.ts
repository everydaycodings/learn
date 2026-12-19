import type { GlossaryEntry, LangId, LessonMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  block: { term: "Block cipher", definition: "A keyed function that maps exactly 16 bytes to 16 bytes and can be run backwards with the same key. AES is one. On its own it cannot handle messages of other lengths; a mode does that." },
  mode: { term: "Mode of operation", definition: "The rule for calling a block cipher many times on a long message. ECB, CBC, CTR and GCM are modes. The mode decides what leaks, what can be parallelised, and whether tampering is detected." },
  iv: { term: "IV", definition: "Initialisation vector: the 16 extra bytes CBC mixes into the first block. It is public and stored with the ciphertext, but for CBC it must be unpredictable, so use random bytes." },
  nonce: { term: "Nonce", definition: "A number used once. For CTR and GCM it is the 12-byte prefix of every counter block. It is public, stored next to the ciphertext, and must never repeat under the same key." },
  padding: { term: "Padding", definition: "Extra bytes added so the message fills whole blocks. PKCS#7 appends N bytes that all have the value N, where N is between 1 and 16. ECB and CBC need it; CTR and GCM do not." },
  keystream: { term: "Keystream", definition: "A stream of bytes that looks random, made by encrypting counters. XORing it into the plaintext gives ciphertext, and XORing it again gives the plaintext back." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering. Decryption fails unless both the ciphertext and any associated data are exactly what was sealed. AES-GCM and ChaCha20-Poly1305 are the usual choices." },
  aad: { term: "Associated data", definition: "Data that travels in the clear but is covered by the authentication tag, such as a record ID or a protocol version. Change it and decryption fails." },
  tag: { term: "Tag", definition: "The 16-byte authenticator GCM appends. Decryption recomputes it and refuses to return anything if it does not match." },
  ghash: { term: "GHASH", definition: "The keyed hash inside GCM. It treats the data as coefficients of a polynomial over GF(2¹²⁸) and evaluates it at the secret point H, the encryption of 16 zero bytes." },
}

const references: Reference[] = [
  {
    title: "NIST SP 800-38A: Recommendation for Block Cipher Modes of Operation: Methods and Techniques",
    href: "https://csrc.nist.gov/pubs/sp/800/38/a/final",
    note: "Defines ECB, CBC, CFB, OFB and CTR, including the IV and counter requirements.",
  },
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "The GCM specification: counter layout, GHASH, tag length, and the limits on nonces and message length in section 8.",
  },
  {
    title: "NIST SP 800-38E: The XTS-AES Mode for Confidentiality on Storage Devices",
    href: "https://csrc.nist.gov/pubs/sp/800/38/e/final",
    note: "The mode used for disk encryption, with the reasons it has no nonce or tag.",
  },
  {
    title: "RFC 5116: An Interface and Algorithms for Authenticated Encryption",
    href: "https://www.rfc-editor.org/rfc/rfc5116",
    note: "The AEAD interface every modern library follows: key, nonce, plaintext and associated data in; ciphertext with tag out.",
  },
  {
    title: "RFC 8439: ChaCha20 and Poly1305 for IETF Protocols",
    href: "https://www.rfc-editor.org/rfc/rfc8439",
    note: "The other AEAD you should know, with the same nonce rules as GCM.",
  },
  {
    title: "RFC 8452: AES-GCM-SIV: Nonce Misuse-Resistant Authenticated Encryption",
    href: "https://www.rfc-editor.org/rfc/rfc8452",
    note: "What to use when you cannot guarantee unique nonces.",
  },
  {
    title: "Block cipher mode of operation (Wikipedia)",
    href: "https://en.wikipedia.org/wiki/Block_cipher_mode_of_operation",
    note: "Includes the ECB penguin and diagrams of every mode.",
  },
  {
    title: "Padding oracle attack (Wikipedia)",
    href: "https://en.wikipedia.org/wiki/Padding_oracle_attack",
    note: "How an error message about padding lets an attacker decrypt CBC, one byte at a time.",
  },
]

export const meta: LessonMeta = { langs, code: ["modes", "safe"], glossary, references }
