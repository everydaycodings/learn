// Digital signatures: Schnorr on the tiny curve, ECDSA on any curve, deterministic nonces (RFC 6979) and the nonce-reuse attack.
// Every number in the digital-signatures lesson comes from here. Curve arithmetic is lib/ecc.ts, the hash is lib/sha256.ts.
// Checked in lib/__checks__/signatures.check.ts against RFC 6979 A.2.5 (P-256 ECDSA), RFC 8032 section 7.1 (Ed25519, through node:crypto) and by brute force.
import { TINY, P256, add, inv, mod, mul, neg, onCurve, same, type Curve, type Point } from "./ecc.ts"
import { sha256, hmac, fromText, toHex, type Bytes } from "./sha256.ts"

export { TINY, P256, fromText, toHex }
export type { Curve, Point, Bytes }
type P = NonNullable<Point>

// ---- The running example: one message, one fixed tiny private key ----
export const MESSAGE = "pay Bob 5"
export const TAMPERED = "pay Bob 50"
export const D = 9n // Alice's private key on the tiny curve
export const MALLORY_D = 4n // someone else's key, for "the wrong public key"
export const n = TINY.n // 19

export const keyOf = (d: bigint): P => mul(TINY, d, TINY.g)!
export const Q = keyOf(D)

// ---- Schnorr on the tiny curve ----
/** Which pieces the challenge hash covers. The real scheme hashes all three. */
export type Parts = { R: boolean; Q: boolean; m: boolean }
export const ALL: Parts = { R: true, Q: true, m: true }

/** Bytes of a point on the tiny curve: x then y, one byte each (both are below 17). */
export const pointBytes = (P: P): Bytes => [Number(P.x), Number(P.y)]

/** Fold a hash into a number mod `m`, byte by byte: the same loop works in every language and equals the whole digest mod m. */
export function foldMod(digest: Bytes, m: bigint): bigint {
  let acc = 0n
  for (const b of digest) acc = (acc * 256n + BigInt(b)) % m
  return acc
}

/** e = H(R, Q, message) mod 19, with each piece optional so the lesson can show why it is there. */
export function challenge(R: P, Qp: P, msg: string, parts: Parts = ALL): bigint {
  const bytes = [...(parts.R ? pointBytes(R) : []), ...(parts.Q ? pointBytes(Qp) : []), ...(parts.m ? fromText(msg) : [])]
  return foldMod(sha256(bytes), n)
}

/** A deterministic nonce in 1..18, from the private key and the message, so the same message always gets the same k. */
export const nonceFor = (d: bigint, msg: string): bigint => foldMod(sha256([Number(d), ...fromText(msg)]), n - 1n) + 1n

export type Sig = { R: P; s: bigint }
export type Signed = Sig & { k: bigint; e: bigint }

export function sign(d: bigint, msg: string, k: bigint = nonceFor(d, msg), parts: Parts = ALL): Signed {
  const R = mul(TINY, k, TINY.g)!
  const e = challenge(R, keyOf(d), msg, parts)
  return { R, s: mod(k + e * d, n), k, e }
}

export type Check = { ok: boolean; why: string; e: bigint; left: Point; right: Point }
/** Check s·G = R + e·Q. `why` says in words which test failed. */
export function verify(Qp: P, msg: string, sig: { R: Point; s: bigint }, parts: Parts = ALL): Check {
  const none = { e: 0n, left: null, right: null }
  if (!sig.R || !onCurve(TINY, sig.R)) return { ok: false, why: "R is not a point on the curve", ...none }
  if (sig.s < 0n || sig.s >= n) return { ok: false, why: "s is not between 0 and 18", ...none }
  const e = challenge(sig.R, Qp, msg, parts)
  const left = mul(TINY, sig.s, TINY.g)
  const right = add(TINY, sig.R, mul(TINY, e, Qp))
  return { ok: same(left, right), why: same(left, right) ? "both sides land on the same point" : "the two sides land on different points", e, left, right }
}

/** Every curve point except infinity, for choosing an R. */
export const POINTS: P[] = Array.from({ length: 18 }, (_, i) => mul(TINY, BigInt(i + 1), TINY.g)!)

/** How many of the 18 × 19 = 342 possible (R, s) pairs pass for this message and key. Each R has exactly one s that does. */
export function luck(Qp: P, msg: string): { valid: number; total: number } {
  let valid = 0
  for (const R of POINTS) for (let s = 0n; s < n; s++) if (verify(Qp, msg, { R, s }).ok) valid++
  return { valid, total: POINTS.length * Number(n) }
}

// ---- Why the challenge hashes R, Q and the message: each piece, left out, opens a forgery ----
/** Without R: pick any s, solve for R = s·G − e·Q. No key needed. */
export function forgeWithoutR(Qp: P, msg: string, s: bigint, scheme: Parts = ALL): Sig {
  const parts = { ...scheme, R: false } // the attacker can only predict e if it does not depend on R
  const e = challenge(Qp, Qp, msg, parts) // R is not hashed in this guess, so its value does not matter here
  const R = add(TINY, mul(TINY, s, TINY.g), neg(TINY, mul(TINY, e, Qp)))
  if (!R) throw new Error("pick another s")
  return { R, s }
}
/** Without the message: a signature on one message verifies on any other. */
export const signWithoutM = (d: bigint, msg: string) => sign(d, msg, undefined, { R: true, Q: true, m: false })
/** Without Q: a signature for key Q is also one for Q + t·G, for any t the attacker likes. */
export function shiftKey(d: bigint, msg: string, t: bigint, parts: Parts = { R: true, Q: false, m: true }): { sig: Sig; Q2: P } {
  const sg = sign(d, msg, undefined, parts)
  return { sig: { R: sg.R, s: mod(sg.s + sg.e * t, n) }, Q2: add(TINY, keyOf(d), mul(TINY, t, TINY.g))! }
}

/** Two signatures with the same nonce give away d in Schnorr: s1 − s2 = (e1 − e2)·d. */
export function schnorrReuse(a: Signed, b: Signed): bigint {
  return mod((a.s - b.s) * inv(a.e - b.e, n), n)
}

// ---- ECDSA, on any curve ----
/** The hash as a number: the leftmost bits, as many as the order has (RFC 6979 section 2.3.2, FIPS 186-5 section 6.4). */
export function bits2int(c: Curve, h: Bytes): bigint {
  const qlen = c.n.toString(2).length
  let v = 0n
  for (const b of h) v = (v << 8n) | BigInt(b)
  const blen = h.length * 8
  return blen > qlen ? v >> BigInt(blen - qlen) : v
}

export type Ecdsa = { r: bigint; s: bigint }
export const ecdsaHash = (msg: string): Bytes => sha256(fromText(msg))

/** r = x of k·G, s = k⁻¹ (z + r·d) mod n. Returns null when r or s is 0, and the caller must try another k. */
export function ecdsaSign(c: Curve, d: bigint, h: Bytes, k: bigint): Ecdsa | null {
  const R = mul(c, k, c.g)
  if (!R) return null
  const r = mod(R.x, c.n)
  const s = mod(inv(k, c.n) * (bits2int(c, h) + r * d), c.n)
  return r === 0n || s === 0n ? null : { r, s }
}

/** u1·G + u2·Q with u1 = z/s and u2 = r/s; the signature is good when that point's x is r. */
export function ecdsaVerify(c: Curve, Qp: P, h: Bytes, sig: Ecdsa): boolean {
  const { r, s } = sig
  if (r < 1n || r >= c.n || s < 1n || s >= c.n || !onCurve(c, Qp)) return false
  const w = inv(s, c.n)
  const X = add(c, mul(c, mod(bits2int(c, h) * w, c.n), c.g), mul(c, mod(r * w, c.n), Qp))
  return !!X && mod(X.x, c.n) === r
}

/** (r, s) and (r, n − s) both verify. Rules such as Bitcoin's "low s" accept only the smaller one. */
export const flipS = (c: Curve, sig: Ecdsa): Ecdsa => ({ r: sig.r, s: c.n - sig.s })
export const lowS = (c: Curve, sig: Ecdsa): Ecdsa => (sig.s * 2n > c.n ? flipS(c, sig) : sig)

/** Two ECDSA signatures with the same k (so the same r): k = (z1 − z2)/(s1 − s2), then d = (s1·k − z1)/r. */
export function ecdsaReuse(c: Curve, z1: bigint, s1: bigint, z2: bigint, s2: bigint, r: bigint): { k: bigint; d: bigint } {
  const k = mod((z1 - z2) * inv(s1 - s2, c.n), c.n)
  return { k, d: mod((s1 * k - z1) * inv(r, c.n), c.n) }
}

// ---- Deterministic nonces: RFC 6979 section 3.2, with HMAC-SHA-256 ----
export function rfc6979(c: Curve, d: bigint, h: Bytes): bigint {
  const qlen = c.n.toString(2).length
  const rolen = Math.ceil(qlen / 8)
  const octets = (x: bigint): Bytes => Array.from({ length: rolen }, (_, i) => Number((x >> BigInt(8 * (rolen - 1 - i))) & 0xffn))
  const key = [...octets(d), ...octets(mod(bits2int(c, h), c.n))]
  let V: Bytes = new Array<number>(32).fill(1)
  let K: Bytes = new Array<number>(32).fill(0)
  K = hmac(K, [...V, 0, ...key]); V = hmac(K, V)
  K = hmac(K, [...V, 1, ...key]); V = hmac(K, V)
  for (;;) {
    let T: Bytes = []
    while (T.length * 8 < qlen) { V = hmac(K, V); T = [...T, ...V] }
    const k = bits2int(c, T)
    if (k >= 1n && k < c.n) return k
    K = hmac(K, [...V, 0]); V = hmac(K, V)
  }
}

/** ECDSA with the RFC 6979 nonce: the same key and message always give the same signature. */
export function ecdsaSignDet(c: Curve, d: bigint, h: Bytes): Ecdsa & { k: bigint } {
  const k = rfc6979(c, d, h)
  const sg = ecdsaSign(c, d, h, k)
  if (!sg) throw new Error("r or s was 0: RFC 6979 would continue with the next candidate")
  return { ...sg, k }
}

// ---- The nonce-reuse lab on P-256: RFC 6979's own key and its nonce for "sample", used twice ----
export const LAB = {
  d: 0xc9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721n,
  k: 0xa6e3c57dd01abe90086538398355dd4c3b17aa873382b0f24d6129493d8aad60n,
  msgs: [MESSAGE, "pay Bob 500"] as const,
}
export function labSignatures(reuse: boolean) {
  const Qp = mul(P256, LAB.d, P256.g)!
  const rows = LAB.msgs.map((m, i) => {
    const h = ecdsaHash(m)
    const k = reuse || i === 0 ? LAB.k : LAB.k + 1n
    const sg = ecdsaSign(P256, LAB.d, h, k)!
    return { m, h, z: bits2int(P256, h), ...sg, k }
  })
  const rec = ecdsaReuse(P256, rows[0].z, rows[0].s, rows[1].z, rows[1].s, rows[0].r)
  return { Q: Qp, rows, recovered: rec, recoveredPoint: mul(P256, rec.d, P256.g)!, works: rec.d === LAB.d }
}

export const hex = (v: bigint, bytes = 32) => v.toString(16).padStart(bytes * 2, "0")
