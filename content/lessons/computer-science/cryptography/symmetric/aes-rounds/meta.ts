import type { GlossaryEntry, LangId, LessonMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  state: { term: "State", definition: "The 16 bytes AES is currently working on, arranged as a 4×4 grid filled column by column. Every round step reads and rewrites it." },
  sbox: { term: "S-box", definition: "A fixed 256-entry lookup table that replaces each byte with another. It is the only non-linear step in AES, and it is built from the multiplicative inverse in GF(2⁸) followed by a fixed bit-mixing map." },
  gf256: { term: "GF(2⁸)", definition: "A field of 256 elements where a byte is a polynomial of degree 7 or less with 0/1 coefficients. Addition is XOR; multiplication is polynomial multiplication reduced by x⁸ + x⁴ + x³ + x + 1." },
  roundkey: { term: "Round key", definition: "A 16-byte slice of the expanded key, XORed into the state once per round. Eleven of them are derived from the 16-byte AES-128 key." },
  rcon: { term: "Rcon", definition: "The round constant: 01, 02, 04, 08, 10, 20, 40, 80, 1B, 36. Each is XORed into the first byte of a key-schedule word so the round keys differ even for a weak key like all zeros." },
  confusion: { term: "Confusion", definition: "Making the relationship between key and ciphertext too tangled to untangle. In AES, the S-box provides it." },
  diffusion: { term: "Diffusion", definition: "Spreading each input bit's influence over many output bits. In AES, ShiftRows and MixColumns provide it." },
  word: { term: "Word", definition: "Four bytes treated as a unit. The AES-128 key schedule produces 44 words, which are grouped into 11 round keys." },
  nonce: { term: "Nonce", definition: "A number used once. For AES-GCM it is 12 bytes, public, stored next to the ciphertext, and must never repeat under the same key." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering. Decryption fails unless both the ciphertext and any associated data are exactly what was sealed. AES-GCM is the usual choice." },
}

const references: Reference[] = [
  {
    title: "FIPS 197: Advanced Encryption Standard (AES), updated 2023",
    href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.197-upd1.pdf",
    note: "The standard itself. Section 5 defines the cipher, section 5.2 the key expansion, Appendix B a worked example.",
  },
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "The specification for AES-GCM, including the rules on nonces and the 2^32 limit for random ones.",
  },
  {
    title: "The Design of Rijndael, Joan Daemen and Vincent Rijmen (Springer, 2nd edition, 2020)",
    href: "https://link.springer.com/book/10.1007/978-3-662-60769-5",
    note: "Written by the designers. Explains why each step is shaped the way it is.",
  },
]

export const meta: LessonMeta = { langs, code: ["aes", "gcm"], glossary, references }
