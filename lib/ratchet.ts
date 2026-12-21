// The Double Ratchet (Signal specification) for teaching: the symmetric chain, the Diffie-Hellman ratchet, headers,
// skipped keys and a thief who holds a copy of one phone. Built on lib/hmac.ts (HMAC-SHA-256), lib/kdf.ts (HKDF), lib/modes.ts (AES-128-GCM)
// and a small X25519 (RFC 7748) written here with BigInt. Teaching code, not constant-time: real products use libsignal.
// Bytes are lists of numbers 0..255. Every number the lesson shows comes from this file.
import { sha256 } from "./sha256.ts"
import { hmacSha256, fromText, fromHex, toHex, type Bytes } from "./hmac.ts"
import { hkdf } from "./kdf.ts"
import { gcm, gcmOpen } from "./modes.ts"
import { modPow } from "./dh.ts"

export { fromText, fromHex, toHex, hkdf, hmacSha256, sha256 }
export type { Bytes }

export const be32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
export const text = (b: Bytes) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "\u00b7")).join("")
const zeros = (n: number): Bytes => new Array<number>(n).fill(0)
const same = (a: Bytes, b: Bytes) => a.length === b.length && a.every((x, i) => x === b[i])

// ---- X25519, RFC 7748 section 5 ----------------------------------------------------------------------------
const Q = 2n ** 255n - 19n
const mod = (a: bigint) => ((a % Q) + Q) % Q
const inv = (a: bigint) => { let r = 1n, b = mod(a), e = Q - 2n; while (e > 0n) { if (e & 1n) r = (r * b) % Q; b = (b * b) % Q; e >>= 1n } return r }
const fromLE = (b: Bytes) => b.reduceRight((acc, x) => (acc << 8n) | BigInt(x), 0n)
const toLE = (n: bigint): Bytes => Array.from({ length: 32 }, (_, i) => Number((n >> BigInt(8 * i)) & 255n))

/** X25519(k, u): the scalar k is clamped, the top bit of u is ignored (RFC 7748 section 5). */
export function x25519(k: Bytes, u: Bytes): Bytes {
  const kk = k.slice(); kk[0] &= 248; kk[31] &= 127; kk[31] |= 64
  const kn = fromLE(kk), x1 = fromLE([...u.slice(0, 31), u[31] & 127]) % Q
  let x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, swap = 0n
  for (let t = 254n; t >= 0n; t--) {
    const bit = (kn >> t) & 1n
    swap ^= bit
    if (swap) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2] }
    swap = bit
    const A = x2 + z2, AA = mod(A * A), B = x2 - z2, BB = mod(B * B), E = AA - BB
    const C = x3 + z3, D = x3 - z3, DA = mod(D * A), CB = mod(C * B)
    x3 = mod((DA + CB) ** 2n); z3 = mod(x1 * mod((DA - CB) ** 2n))
    x2 = mod(AA * BB); z2 = mod(E * (AA + 121665n * E))
  }
  if (swap) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2] }
  return toLE(mod(x2 * inv(z2)))
}
export const BASE: Bytes = [9, ...zeros(31)]
export const publicKey = (priv: Bytes) => x25519(priv, BASE)
/** The shared secret, or null when it is all zeros (a low-order public key, RFC 7748 section 6.1). */
export function dh(priv: Bytes, pub: Bytes): Bytes | null {
  const out = x25519(priv, pub)
  return out.every((x) => x === 0) ? null : out
}

// ---- the two key functions of the specification (section 3.2) -----------------------------------------------
export const INFO_RK = fromText("ratchet root v1")
export const INFO_MSG = fromText("ratchet message v1")
/** KDF_CK: one HMAC with the constant 0x01 gives the message key, one with 0x02 gives the next chain key. */
export const kdfCk = (ck: Bytes) => ({ mk: hmacSha256(ck, [1]), next: hmacSha256(ck, [2]) })
/** KDF_RK: HKDF with the root key as salt and the Diffie-Hellman output as input, 64 bytes: new root key, then chain key. */
export function kdfRk(rk: Bytes, dhOut: Bytes) {
  const o = hkdf(dhOut, rk, INFO_RK, 64)
  return { rk: o.slice(0, 32), ck: o.slice(32) }
}
/** The chain key after n steps, and the message key of step n (the Nth message key, counting from 0). */
export function chainAt(ck: Bytes, n: number) {
  let c = ck
  for (let i = 0; i < n; i++) c = kdfCk(c).next
  return { ck: c, mk: kdfCk(c).mk }
}

// ---- the lock: one message key makes one AES-128-GCM key and nonce ------------------------------------------
export const lockKeys = (mk: Bytes) => { const o = hkdf(mk, zeros(32), INFO_MSG, 28); return { key: o.slice(0, 16), nonce: o.slice(16) } }
export const seal = (mk: Bytes, pt: Bytes, ad: Bytes): Bytes => { const { key, nonce } = lockKeys(mk); const r = gcm(pt, key, nonce, ad); return [...r.ct, ...r.tag] }
export function open(mk: Bytes, blob: Bytes, ad: Bytes): Bytes | null {
  if (blob.length < 16) return null
  const { key, nonce } = lockKeys(mk)
  return gcmOpen(blob.slice(0, -16), blob.slice(-16), key, nonce, ad)
}

// ---- the running example: fixed test keys ---------------------------------------------------------------------
export const SK: Bytes = sha256(fromText("ratchet test shared secret")) // stands for the secret X3DH or PQXDH agreed
export const AD0: Bytes = fromText("alice+bob ratchet v1") // stands for the two identity keys that X3DH puts in the associated data
export const privOf = (who: "alice" | "bob", i: number): Bytes => sha256(fromText(`ratchet test ${who} key ${i}`))
export const MAX_SKIP = 10
export const MAX_STORED = 20
export const CHAT_SENDERS = "AABBAABA"
export const CHAT_TEXTS = ["hi bob", "lunch at noon?", "yes, noon works", "see you at the cafe", "on my way", "running 5 minutes late", "no problem", "arrived"]

// ---- the state and the two steps ------------------------------------------------------------------------------
export type Pair = { priv: Bytes; pub: Bytes }
export type Skipped = { pub: string; n: number; mk: Bytes }
export type State = { dhs: Pair; dhr: Bytes | null; rk: Bytes; cks: Bytes | null; ckr: Bytes | null; ns: number; nr: number; pn: number; skipped: Skipped[]; fresh: Bytes[] }
export type Header = { pub: Bytes; pn: number; n: number }
export type Message = { header: Header; ct: Bytes }
const pair = (priv: Bytes): Pair => ({ priv, pub: publicKey(priv) })
export const headerBytes = (h: Header): Bytes => [...h.pub, ...be32(h.pn), ...be32(h.n)]
export const clone = (s: State): State => structuredClone(s)

/** Alice starts: she knows Bob's first ratchet public key, so she can already make a sending chain. `fresh` are the private keys she will use next, in order. */
export function initAlice(sk: Bytes, bobPub: Bytes, fresh: Bytes[]): State {
  const dhs = pair(fresh[0])
  const o = kdfRk(sk, dh(dhs.priv, bobPub)!)
  return { dhs, dhr: bobPub, rk: o.rk, cks: o.ck, ckr: null, ns: 0, nr: 0, pn: 0, skipped: [], fresh: fresh.slice(1) }
}
/** Bob starts with his first key pair and no chains: he can only receive until Alice's first message arrives. */
export const initBob = (sk: Bytes, bobPriv: Bytes, fresh: Bytes[]): State => ({ dhs: pair(bobPriv), dhr: null, rk: sk, cks: null, ckr: null, ns: 0, nr: 0, pn: 0, skipped: [], fresh })

export function encrypt(s: State, pt: Bytes, ad: Bytes = AD0): { state: State; msg: Message; mk: Bytes } {
  if (!s.cks) throw new Error("no sending chain yet: this side must receive first")
  const t = clone(s)
  const { mk, next } = kdfCk(s.cks)
  const header: Header = { pub: s.dhs.pub, pn: s.pn, n: s.ns }
  t.cks = next; t.ns += 1
  return { state: t, msg: { header, ct: seal(mk, pt, [...ad, ...headerBytes(header)]) }, mk }
}

export type Opts = { maxSkip?: number; commitEarly?: boolean }
export type Opened = { state: State; plain: Bytes | null; error: string | null; work: number }
const hx = toHex
const NEEDS_TOO_MUCH = 200000 // when no limit is set, a lab stops pretending to compute past this and reports the cost instead

function storeSkipped(t: State, pub: Bytes, n: number, mk: Bytes) {
  t.skipped.push({ pub: hx(pub), n, mk })
  if (t.skipped.length > MAX_STORED) t.skipped.shift() // the oldest key is dropped, and its message can never be opened
}

/** Open one message. State changes only when it authenticates (the specification, section 3.5); `commitEarly` is the broken version for the break-it lab. */
export function decrypt(s: State, msg: Message, ad: Bytes = AD0, opts: Opts = {}): Opened {
  const maxSkip = opts.maxSkip ?? MAX_SKIP
  const t = clone(s)
  let work = 0
  const fail = (error: string): Opened => ({ state: opts.commitEarly ? t : s, plain: null, error, work })
  const h = msg.header
  const fullAd = [...ad, ...headerBytes(h)]
  if (h.pub.length !== 32) return fail("header public key is not 32 bytes")
  // 1. a stored key for a late message
  const at = t.skipped.findIndex((k) => k.pub === hx(h.pub) && k.n === h.n)
  if (at >= 0) {
    const plain = open(t.skipped[at].mk, msg.ct, fullAd)
    if (!plain) return fail("the check failed")
    t.skipped.splice(at, 1)
    return { state: t, plain, error: null, work }
  }
  const skipTo = (until: number): string | null => {
    if (!t.ckr) return null
    if (t.nr + maxSkip < until) return `too many skipped messages (${until - t.nr} is over ${maxSkip})`
    if (until - t.nr > NEEDS_TOO_MUCH) { work += until - t.nr; return `would need ${until - t.nr} keys` }
    while (t.nr < until) {
      const { mk, next } = kdfCk(t.ckr); work++
      storeSkipped(t, t.dhr!, t.nr, mk)
      t.ckr = next; t.nr++
    }
    return null
  }
  // 2. a new ratchet public key: finish the old chain, then take a Diffie-Hellman step
  if (!t.dhr || !same(h.pub, t.dhr)) {
    const e = skipTo(h.pn)
    if (e) return fail(e)
    t.pn = t.ns; t.ns = 0; t.nr = 0; t.dhr = h.pub
    const d1 = dh(t.dhs.priv, t.dhr)
    if (!d1) return fail("the Diffie-Hellman result is all zeros")
    const a = kdfRk(t.rk, d1)
    t.rk = a.rk; t.ckr = a.ck
    t.dhs = pair(t.fresh[0]); t.fresh = t.fresh.slice(1)
    const d2 = dh(t.dhs.priv, t.dhr)
    if (!d2) return fail("the Diffie-Hellman result is all zeros")
    const b = kdfRk(t.rk, d2)
    t.rk = b.rk; t.cks = b.ck
  }
  // 3. skip to this message, then take its key
  if (h.n < t.nr) return fail("this message number was already used")
  const e = skipTo(h.n)
  if (e) return fail(e)
  const { mk, next } = kdfCk(t.ckr!); work++
  t.ckr = next; t.nr++
  const plain = open(mk, msg.ct, fullAd)
  if (!plain) return fail("the check failed")
  return { state: t, plain, error: null, work }
}

/** A short fingerprint of everything a phone holds, to show that a failed message changed nothing. */
export const fingerprint = (s: State): string =>
  toHex(sha256(fromText(JSON.stringify([s.dhs, s.dhr, s.rk, s.cks, s.ckr, s.ns, s.nr, s.pn, s.skipped]))).slice(0, 4))

// ---- a whole chat -----------------------------------------------------------------------------------------------
export type Turn = { i: number; from: "A" | "B"; text: string; msg: Message; mk: Bytes; chain: number }
export type Transcript = { senders: string; turns: Turn[]; snaps: { A: State; B: State }[] } // snaps[t]: both phones after t messages
/** Run a chat where `senders` says who sends each message (it must start with A). Both sides really encrypt and decrypt. */
export function chat(senders: string = CHAT_SENDERS, texts: string[] = CHAT_TEXTS): Transcript {
  const n = senders.length
  const aliceKeys = Array.from({ length: n + 1 }, (_, i) => privOf("alice", i + 1))
  const bobKeys = Array.from({ length: n + 1 }, (_, i) => privOf("bob", i + 1))
  let A = initAlice(SK, publicKey(privOf("bob", 0)), aliceKeys)
  let B = initBob(SK, privOf("bob", 0), bobKeys)
  const snaps = [{ A, B }]
  const turns: Turn[] = []
  let chain = 0
  for (let i = 0; i < n; i++) {
    const from = senders[i] as "A" | "B"
    if (i === 0 || senders[i - 1] !== from) chain++
    const pt = fromText(texts[i] ?? `message ${i + 1}`)
    const sent = encrypt(from === "A" ? A : B, pt)
    const got = decrypt(from === "A" ? B : A, sent.msg)
    if (!got.plain || !same(got.plain, pt)) throw new Error(`message ${i + 1} did not open`)
    if (from === "A") { A = sent.state; B = got.state } else { B = sent.state; A = got.state }
    turns.push({ i: i + 1, from, text: texts[i] ?? `message ${i + 1}`, msg: sent.msg, mk: sent.mk, chain })
    snaps.push({ A, B })
  }
  return { senders, turns, snaps }
}

// ---- the thief: a copy of one phone, and the recorded wire ---------------------------------------------------------
export type Mode = "none" | "symmetric" | "double"
export type Reading = { i: number; opened: boolean; text: string | null }
const LONG_KEY = (): Bytes => hkdf(SK, [], fromText("one long-term key"), 16)
const dirChain = (from: "A" | "B"): Bytes => hkdf(SK, [], fromText(from === "A" ? "alice to bob chain" : "bob to alice chain"), 32)

/** Each message as it travels, under the chosen scheme: one key for everything, one chain per direction, or the double ratchet. */
export function wire(tr: Transcript, mode: Mode): Bytes[] {
  if (mode === "double") return tr.turns.map((t) => [...t.msg.header.pub, ...be32(t.msg.header.pn), ...be32(t.msg.header.n), ...t.msg.ct])
  const k = { A: 0, B: 0 }
  return tr.turns.map((t) => {
    const pt = fromText(t.text)
    if (mode === "none") { const r = gcm(pt, LONG_KEY(), [...zeros(8), ...be32(t.i)], AD0); return [...r.ct, ...r.tag] }
    return seal(chainAt(dirChain(t.from), k[t.from]++).mk, pt, AD0)
  })
}

/** What a thief holding a copy of `who`'s phone after `t` messages can read from the recorded wire. Every reading is a real decryption. */
export function steal(tr: Transcript, t: number, who: "A" | "B", mode: Mode): Reading[] {
  const w = wire(tr, mode)
  const out: Reading[] = tr.turns.map((x) => ({ i: x.i, opened: false, text: null }))
  const done = (i: number, p: Bytes | null) => { if (p) out[i] = { i: i + 1, opened: true, text: text(p) } }
  if (mode === "none") {
    tr.turns.forEach((x, i) => { const b = w[i]; done(i, gcmOpen(b.slice(0, -16), b.slice(-16), LONG_KEY(), [...zeros(8), ...be32(x.i)], AD0)) })
    return out
  }
  if (mode === "symmetric") {
    const sent = { A: 0, B: 0 }
    tr.turns.slice(0, t).forEach((x) => sent[x.from]++) // the thief holds each chain where it stands now
    const seen = { A: 0, B: 0 }
    tr.turns.forEach((x, i) => {
      const idx = seen[x.from]++
      if (idx >= sent[x.from]) done(i, open(chainAt(dirChain(x.from), idx).mk, w[i], AD0))
    })
    return out
  }
  // the double ratchet: the thief starts from the stolen state and follows the wire as a passive listener
  const S = tr.snaps[t][who]
  const chains = new Map<string, { ck: Bytes; n: number }>()
  const keys = new Map<string, Bytes>()
  if (S.cks) chains.set(hx(S.dhs.pub), { ck: S.cks, n: S.ns })
  if (S.ckr && S.dhr) chains.set(hx(S.dhr), { ck: S.ckr, n: S.nr })
  for (const k of S.skipped) keys.set(`${k.pub}:${k.n}`, k.mk)
  const privs = [S.dhs.priv]
  let rk = S.rk
  tr.turns.forEach((x, i) => {
    const h = x.msg.header, id = hx(h.pub), ad = [...AD0, ...headerBytes(h)]
    const kept = keys.get(`${id}:${h.n}`)
    if (kept) { done(i, open(kept, x.msg.ct, ad)); return }
    let c = chains.get(id)
    let fresh: { rk: Bytes; ck: Bytes } | null = null
    if (!c) {
      for (const p of privs) {
        const d = dh(p, h.pub)
        if (!d) continue
        const a = kdfRk(rk, d)
        if (open(chainAt(a.ck, h.n).mk, x.msg.ct, ad)) { fresh = a; c = { ck: a.ck, n: 0 }; break }
      }
      if (!c) return
    }
    if (h.n < c.n) return // that key was used and deleted: a hash cannot be run backwards
    let ck = c.ck
    for (let n = c.n; n < h.n; n++) { const s = kdfCk(ck); keys.set(`${id}:${n}`, s.mk); ck = s.next }
    const s = kdfCk(ck)
    const p = open(s.mk, x.msg.ct, ad)
    if (p) { done(i, p); chains.set(id, { ck: s.next, n: h.n + 1 }); if (fresh) rk = fresh.rk }
  })
  return out
}

/** The rule that the thief's result follows, for the exercise: runs of one sender are chains. Returns the 1-based numbers of messages after t that stay readable. */
export function exposedRule(senders: string, t: number, who: "A" | "B"): number[] {
  const chainOf: number[] = []
  senders.split("").forEach((c, i) => chainOf.push(i === 0 ? 1 : chainOf[i - 1] + (c === senders[i - 1] ? 0 : 1)))
  const c = t === 0 ? (who === "A" ? 1 : 0) : senders[t - 1] === who ? chainOf[t - 1] : chainOf[t - 1] + 1
  return chainOf.map((k, i) => (i >= t && k >= c - 1 && k <= c + 1 ? i + 1 : 0)).filter(Boolean)
}

// ---- toy numbers for the first pictures (the clock of 23 of the Diffie-Hellman lesson) -------------------------------
export const CLOCK = { p: 23, g: 5 }
/** Toy secrets: Bob's first, then Alice's, Bob's reply and Alice's reply. Public numbers 19, 8, 10 and 17; shared numbers 2, 6 and 14. */
export const TOY = { b0: 15, a1: 6, b1: 3, a2: 7 }
export const toyPublic = (secret: number) => modPow(CLOCK.g, secret, CLOCK.p)
/** One toy Diffie-Hellman ratchet step: the shared number on the clock goes into the real key function. */
export function toyDhStep(rk: Bytes, theirPub: number, mySecret: number) {
  const shared = modPow(theirPub, mySecret, CLOCK.p)
  return { pub: toyPublic(mySecret), shared, ...kdfRk(rk, [shared]) }
}
/** Toy chain: small numbers instead of 32 bytes. Anyone can undo it by trying a few numbers; HMAC-SHA-256 cannot be undone. */
export const toyStep = (ck: number) => ({ mk: (ck * ck + 7) % 101, next: (ck * ck * ck + 3) % 101 })

// ---- skipped keys, for the delivery lab and the exercises --------------------------------------------------------------
/** How much one forged header can cost a receiver that has no limit: one HMAC and 32 stored bytes per skipped message number (N is 4 bytes). */
export const worstSkipped = 2 ** 32 - 1
export const worstBytes = worstSkipped * 32
