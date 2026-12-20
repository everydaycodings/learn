// Encoding, hashing and encryption side by side. Base64 (RFC 4648) is written out here; SHA-256 comes from lib/sha256.ts,
// AES-128-GCM from lib/modes.ts. Bytes are lists of numbers 0..255. Teaching code, not constant-time.
import { bitDiff, fromHex, fromText, sha256, toHex, type Bytes } from "./sha256.ts"
import { DEMO, gcm, gcmOpen } from "./modes.ts"
import { hmac } from "./sha256.ts"

export { bitDiff, fromHex, fromText, sha256, toHex }
export type { Bytes }

export const MESSAGE_TEXT = "Hi Bob"
export const MESSAGE: Bytes = fromText(MESSAGE_TEXT)

// ---- Base64 -----------------------------------------------------------------------------------------------
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
const URL_ALPHABET = ALPHABET.slice(0, 62) + "-_"

/** Three bytes (missing ones count as 0) joined into one 24-bit number. */
export const join24 = (chunk: Bytes): number => ((chunk[0] ?? 0) << 16) | ((chunk[1] ?? 0) << 8) | (chunk[2] ?? 0)
/** A 24-bit number cut into four numbers from 0 to 63. */
export const split6 = (n: number): number[] => [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]

/** Everything the lesson shows for one group of up to three bytes. */
export function groupTrace(chunk: Bytes, alphabet = ALPHABET) {
  const n = join24(chunk)
  const sextets = split6(n)
  const keep = chunk.length + 1 // 1 byte -> 2 characters, 2 -> 3, 3 -> 4
  return { chunk, n, sextets, chars: sextets.map((s) => alphabet[s]), keep, pad: 4 - keep }
}

export function base64Encode(data: Bytes, alphabet = ALPHABET, padding = true): string {
  let out = ""
  for (let i = 0; i < data.length; i += 3) {
    const g = groupTrace(data.slice(i, i + 3), alphabet)
    out += g.chars.slice(0, g.keep).join("") + (padding ? "=".repeat(g.pad) : "")
  }
  return out
}

/**
 * Strict decoder. Returns the bytes, or null (never a guess) when the text is not exactly what base64Encode could have written:
 * length not a multiple of 4, a character outside the alphabet, "=" anywhere but the last one or two places,
 * or leftover bits that are not zero (RFC 4648 section 3.5 allows a decoder to reject those).
 */
export function base64Decode(text: string, alphabet = ALPHABET): Bytes | null {
  if (text.length % 4 !== 0) return null
  const padLen = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0
  const body = text.slice(0, text.length - padLen)
  const values = Array.from(body, (c) => alphabet.indexOf(c))
  if (values.includes(-1)) return null
  const out: Bytes = []
  for (let i = 0; i < values.length; i += 4) {
    const group = values.slice(i, i + 4)
    const n = group.reduce((acc, v, k) => acc | (v << (18 - 6 * k)), 0)
    const bytes = [(n >> 16) & 255, (n >> 8) & 255, n & 255].slice(0, Math.floor((group.length * 6) / 8))
    if ((n & ((1 << (24 - 8 * bytes.length)) - 1)) !== 0) return null // leftover bits must be zero
    out.push(...bytes)
  }
  return out
}

export const base64UrlEncode = (data: Bytes) => base64Encode(data, URL_ALPHABET, false)
/** base64url without padding, as JWTs write it: add the "=" back, then decode. */
export const base64UrlDecode = (text: string): Bytes | null => base64Decode(text + "=".repeat((4 - (text.length % 4)) % 4), URL_ALPHABET)

export const hexEncode = toHex
/** URL (percent) encoding of bytes: letters, digits and - . _ ~ stay, every other byte becomes %XX. */
export const percentEncode = (data: Bytes): string =>
  data.map((b) => (/[A-Za-z0-9\-._~]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : "%" + b.toString(16).toUpperCase().padStart(2, "0"))).join("")

export const textOf = (b: Bytes): string => new TextDecoder().decode(new Uint8Array(b))

// ---- hashing ----------------------------------------------------------------------------------------------
/** Flip one bit (0 = the top bit of the first byte) and report how many of the 256 hash bits changed. */
export function flipBit(data: Bytes, bit: number): Bytes {
  const out = data.slice()
  out[bit >> 3] ^= 0x80 >> (bit & 7)
  return out
}
export const hashBitsChanged = (data: Bytes, bit: number): number => bitDiff(sha256(data), sha256(flipBit(data, bit)))

// ---- encryption (AES-128-GCM) -----------------------------------------------------------------------------
export const DEMO_KEY: Bytes = DEMO.key // 000102...0f: shown on the page, so it protects nothing
/** A demo nonce built from a counter. Real code draws 12 random bytes for every message instead. */
export const demoNonce = (n: number): Bytes => [...Array(8).fill(0), (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
export const seal = (msg: Bytes, key: Bytes, nonce: Bytes) => { const { ct, tag } = gcm(msg, key, nonce); return { nonce, ct, tag } }
export const open = (s: { nonce: Bytes; ct: Bytes; tag: Bytes }, key: Bytes): Bytes | null => gcmOpen(s.ct, s.tag, key, s.nonce)

// ---- the break-it lab -------------------------------------------------------------------------------------
export const basicHeader = (user: string, password: string) => "Basic " + base64Encode(fromText(`${user}:${password}`))

export const pinHash = (pin: string) => toHex(sha256(fromText(pin)))
/** Try every 4-digit PIN. Returns the one whose hash matches and how many guesses it took. */
export function crackPin(hash: string): { pin: string; tries: number } | null {
  for (let i = 0; i < 10000; i++) { const pin = String(i).padStart(4, "0"); if (pinHash(pin) === hash) return { pin, tries: i + 1 } }
  return null
}

export const JWT_SECRET = "demo-secret-not-for-real-use"
const jsonBytes = (o: object) => fromText(JSON.stringify(o))
/** HS256 JSON Web Token (RFC 7519, RFC 7515): header.payload.signature, the first two as base64url, signed with HMAC-SHA-256. */
export function jwtSign(payload: object, secret = JWT_SECRET): string {
  const head = base64UrlEncode(jsonBytes({ alg: "HS256", typ: "JWT" })), body = base64UrlEncode(jsonBytes(payload))
  return `${head}.${body}.${base64UrlEncode(hmac(fromText(secret), fromText(`${head}.${body}`)))}`
}
export function jwtPayload(token: string): unknown {
  const b = base64UrlDecode(token.split(".")[1] ?? "")
  return b ? JSON.parse(textOf(b)) : null
}
export const jwtValid = (token: string, secret = JWT_SECRET): boolean => {
  const [h, p, s] = token.split(".")
  return !!s && base64UrlEncode(hmac(fromText(secret), fromText(`${h}.${p}`))) === s
}
