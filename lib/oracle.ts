// Padding oracle lesson: PKCS#7, one CBC decryption, and three ways for a server to answer a damaged message.
// Built on lib/modes.ts (AES-CBC for teaching) and lib/hmac.ts. Teaching code: use a vetted library in real systems.
// Deliberately contains no code that sends many guesses to a server: the lesson explains the attack in words only.
import { blocks, cbc, cbcDecrypt, decryptBlock, pad, toHex, xor, type Bytes } from "./modes.ts"
import { fromText, hmacSha256, sameTag } from "./hmac.ts"

export type { Bytes }
export { toHex, fromText }

const seq = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i)
export const KEY: Bytes = seq(0, 16) // 000102...0f, the key of the block modes lesson
export const IV: Bytes = seq(16, 16) // 101112...1f
export const MAC_KEY: Bytes = fromText("mac-key-4f9a2c")
export const MESSAGE_TEXT = "PAY 100 TO BOB" // 14 bytes, so 2 bytes of padding
export const MESSAGE: Bytes = fromText(MESSAGE_TEXT)

// ---- PKCS#7 padding (RFC 5652 section 6.3) ----------------------------------------------------------------
/** How many bytes padding adds to a message of this length: always 1 to 16. */
export const padLength = (len: number) => 16 - (len % 16)

export type PadResult = { ok: true; n: number } | { ok: false; why: string }
/** The check a receiver runs on the last decrypted block: the last byte says N, and the last N bytes must all be N. */
export function checkPadding(last: Bytes): PadResult {
  const n = last[last.length - 1]
  if (n === 0) return { ok: false, why: "the last byte is 0, and padding is at least 1" }
  if (n > 16) return { ok: false, why: `the last byte is ${n}, and padding is at most 16` }
  if (n > last.length) return { ok: false, why: "more padding than bytes" }
  for (let i = last.length - n; i < last.length; i++) if (last[i] !== n) return { ok: false, why: `the last ${n} bytes are not all ${n}` }
  return { ok: true, n }
}

/** Fraction of random 16-byte blocks that look like valid padding: a block ending in 1, or in 2 2, or in 3 3 3, and so on. */
export const validChance = () => Array.from({ length: 16 }, (_, i) => 256 ** -(i + 1)).reduce((a, b) => a + b, 0)

// ---- one CBC decryption -------------------------------------------------------------------------------------
/** CBC decrypts one block in two steps: the cipher undoes the encryption, then the previous ciphertext block is XORed in. */
export function blockTrace(c: Bytes, prev: Bytes, key: Bytes = KEY) {
  const d = decryptBlock(c, key)
  return { c, prev, d, p: xor(d, prev) }
}

// ---- the three servers ---------------------------------------------------------------------------------------
export type Wire = { iv: Bytes; ct: Bytes; tag: Bytes } // tag is empty for the MAC-then-encrypt wire
export type Step = "length" | "tag" | "decrypt" | "unpad" | "mac"
export type Reply = { reply: string; steps: Step[] }
export type ServerId = "split" | "same" | "etm"

/** MAC-then-encrypt (the old TLS way): MAC the message, add it to the message, pad, then encrypt all of it. */
export function sealMtE(msg: Bytes = MESSAGE, iv: Bytes = IV): Wire {
  return { iv, ct: cbc(pad([...msg, ...hmacSha256(MAC_KEY, msg)]), KEY, iv), tag: [] }
}
/** Encrypt-then-MAC: pad and encrypt the message, then MAC the IV and the ciphertext. */
export function sealEtM(msg: Bytes = MESSAGE, iv: Bytes = IV): Wire {
  const ct = cbc(pad(msg), KEY, iv)
  return { iv, ct, tag: hmacSha256(MAC_KEY, [...iv, ...ct]) }
}

const wholeBlocks = (ct: Bytes) => ct.length > 0 && ct.length % 16 === 0

function openMtE(w: Wire, split: boolean): Reply {
  const steps: Step[] = ["length"]
  const say = (reason: string, generic: string) => ({ reply: split ? reason : generic, steps })
  if (!wholeBlocks(w.ct)) return say("bad length", "invalid message")
  steps.push("decrypt")
  const plain = cbcDecrypt(w.ct, KEY, w.iv)
  steps.push("unpad")
  const p = checkPadding(plain.slice(-16))
  if (!p.ok) return say("bad padding", "invalid message")
  const body = plain.slice(0, plain.length - p.n)
  steps.push("mac")
  const msg = body.slice(0, -32)
  if (body.length < 32 || !sameTag(body.slice(-32), hmacSha256(MAC_KEY, msg))) return say("bad mac", "invalid message")
  return { reply: "ok", steps }
}

function openEtM(w: Wire): Reply {
  const steps: Step[] = ["length", "tag"]
  const no = { reply: "invalid message", steps }
  if (w.tag.length !== 32 || !wholeBlocks(w.ct) || w.iv.length !== 16) return no
  if (!sameTag(w.tag, hmacSha256(MAC_KEY, [...w.iv, ...w.ct]))) return no // nothing is decrypted before this passes
  steps.push("decrypt", "unpad")
  return checkPadding(cbcDecrypt(w.ct, KEY, w.iv).slice(-16)).ok ? { reply: "ok", steps } : no
}

export const open = (id: ServerId, w: Wire): Reply => (id === "etm" ? openEtM(w) : openMtE(w, id === "split"))
export const seal = (id: ServerId): Wire => (id === "etm" ? sealEtM() : sealMtE())

export const SERVERS: { id: ServerId; name: string; blurb: string }[] = [
  { id: "split", name: "MAC then encrypt, two error messages", blurb: "Decrypts first, then says \u201cbad padding\u201d or \u201cbad mac\u201d." },
  { id: "same", name: "MAC then encrypt, one error message", blurb: "Decrypts first, but every failure says \u201cinvalid message\u201d." },
  { id: "etm", name: "Encrypt then MAC, tag first", blurb: "Checks the tag before it decrypts anything, and says \u201cinvalid message\u201d." },
]

// ---- damaged messages ------------------------------------------------------------------------------------------
const flip = (b: Bytes, i: number): Bytes => b.map((x, j) => (j === i ? x ^ 1 : x))
export type Damage = { id: string; label: string; edit: (w: Wire) => Wire }
export const DAMAGE: Damage[] = [
  { id: "none", label: "Untouched message", edit: (w) => w },
  { id: "first", label: "One bit flipped in the first ciphertext block", edit: (w) => ({ ...w, ct: flip(w.ct, 0) }) },
  {
    id: "before-last",
    label: "One bit flipped in the last byte of the block just before the last one (in the IV when there is only one block)",
    edit: (w) => (w.ct.length > 16 ? { ...w, ct: flip(w.ct, w.ct.length - 17) } : { ...w, iv: flip(w.iv, 15) }),
  },
  { id: "cut", label: "Last block cut off", edit: (w) => ({ ...w, ct: w.ct.slice(0, -16) }) },
  { id: "ragged", label: "One byte cut off the end", edit: (w) => ({ ...w, ct: w.ct.slice(0, -1) }) },
  { id: "empty", label: "Nothing at all", edit: (w) => ({ ...w, ct: [] }) },
]

/** The reply of every server to every damaged message. */
export function table() {
  return DAMAGE.map((d) => ({ damage: d, replies: SERVERS.map((s) => open(s.id, d.edit(seal(s.id)))) }))
}
/** How many different failure replies a server gave over the damaged messages. One is the goal. */
export function failureReplies(id: ServerId): string[] {
  const t = table()
  const col = SERVERS.findIndex((s) => s.id === id)
  return [...new Set(t.map((r) => r.replies[col].reply).filter((r) => r !== "ok"))]
}

// ---- cost, in words (Vaudenay 2002): at most 256 guesses for each byte of a block ---------------------------------
export const GUESSES_PER_BYTE = 256
export const worstCase = (blockCount: number) => GUESSES_PER_BYTE * 16 * blockCount
