// A non-interactive Schnorr proof of knowing a secret, in the 2048-bit group of RFC 3526 (group 14). Node built-ins only.
// The challenge is made as RFC 8235 section 2.3 says: SHA-256 over g, t, y and the message, each with its length in front as 4 bytes.
import { createHash, randomBytes } from "node:crypto"

// @step group
const P = BigInt("0x" + `
  FFFFFFFF FFFFFFFF C90FDAA2 2168C234 C4C6628B 80DC1CD1
  29024E08 8A67CC74 020BBEA6 3B139B22 514A0879 8E3404DD
  EF9519B3 CD3A431B 302B0A6D F25F1437 4FE1356D 6D51C245
  E485B576 625E7EC6 F44C42E9 A637ED6B 0BFF5CB6 F406B7ED
  EE386BFB 5A899FA5 AE9F2411 7C4B1FE6 49286651 ECE45B3D
  C2007CB8 A163BF05 98DA4836 1C55D39A 69163FA8 FD24CF5F
  83655D23 DCA3AD96 1C62F356 208552BB 9ED52907 7096966D
  670C354E 4ABC9804 F1746C08 CA18217C 32905E46 2E36CE3B
  E39E772C 180E8603 9B2783A2 EC07A28F B5C55DF0 6F4C52C9
  DE2BCBF6 95581718 3995497C EA956AE5 15D22618 98FA0510
  15728E5A 8AACAA68 FFFFFFFF FFFFFFFF
`.replace(/\s+/g, "")) // @note RFC 3526 section 3. A safe prime: p = 2q + 1 with q prime as well.
const Q = (P - 1n) / 2n // @note The prime order of the group we work in. Exponents live on a clock with q hours.
const G = 2n // @note 2 is a square modulo p, because p is 7 modulo 8, so it generates the group of q elements and not a bigger one.
const SIZE = 256 // bytes in a 2048-bit number

function modpow(base: bigint, exp: bigint, m: bigint): bigint {
  let result = 1n
  base %= m
  for (; exp > 0n; exp >>= 1n) {
    if (exp & 1n) result = (result * base) % m
    base = (base * base) % m
  }
  return result
}
const mod = (a: bigint, m: bigint): bigint => ((a % m) + m) % m
const bytes = (n: bigint): Buffer => Buffer.from(n.toString(16).padStart(SIZE * 2, "0"), "hex")
// @end

// @step random
function randomScalar(): bigint {
  const raw = BigInt("0x" + randomBytes(SIZE + 8).toString("hex")) // @note The operating system's secure random numbers, never Math.random(). 64 spare bits make the bias below 2^-64.
  return (raw % (Q - 1n)) + 1n // @note Uniform from 1 to q - 1, up to that bias.
}
// @end

// @step challenge
function challenge(y: bigint, t: bigint, message: Buffer): bigint {
  const h = createHash("sha256")
  for (const item of [bytes(G), bytes(t), bytes(y), message]) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(item.length) // @note The length goes first, so ab+c and a+bc cannot hash alike.
    h.update(len).update(item) // @note g, t, y and the message are all inside the hash. Leave out t or y and anyone can forge a proof.
  }
  return BigInt("0x" + h.digest("hex")) % Q // @note 256 bits, far below q, so no reduction happens. A cheater has 1 chance in 2^256.
}
// @end

// @step prove
function prove(x: bigint, message: Buffer, r: bigint): [bigint, bigint] {
  const y = modpow(G, x, P)
  const t = modpow(G, r, P) // @note Message 1, made by the prover alone: t = g^r.
  const c = challenge(y, t, message) // @note Message 2 is a hash, so no verifier has to be online.
  return [t, mod(r + c * x, Q)] // @note Message 3: s = r + c*x mod q.
}
// @end

// @step verify
function verify(y: bigint, proof: [bigint, bigint], message: Buffer): boolean {
  const [t, s] = proof
  for (const element of [y, t]) {
    if (!(element > 1n && element < P && modpow(element, Q, P) === 1n)) return false // @note Both must be members of the group of q elements, and not 0, 1 or a number outside it.
  }
  if (!(s >= 0n && s < Q)) return false // @note s + q would otherwise give a second proof for the same statement.
  const c = challenge(y, t, message)
  return modpow(G, s, P) === (t * modpow(y, c, P)) % P // @note Same check as the toy: g^s = t * y^c.
}
// @end

// @step extract
function extract(c1: bigint, s1: bigint, c2: bigint, s2: bigint): bigint {
  return mod((s1 - s2) * modpow(mod(c1 - c2, Q), Q - 2n, Q), Q) // @note One r used twice: s1 - s2 = (c1 - c2)*x, so the secret comes out by one division (multiplying by the power q - 2).
}
// @end

// @step run
const yes = (v: boolean): string => (v ? "true" : "false")

const x = randomScalar()
const y = modpow(G, x, P)
const msg = Buffer.from("log me in")
const out = Buffer.from("log me out")
const r = randomScalar()
const proof = prove(x, msg, r)
console.log(`group          : RFC 3526 group 14, p has ${P.toString(2).length} bits, q has ${Q.toString(2).length} bits`)
console.log(`order of g     : g^q mod p = 1 is ${yes(modpow(G, Q, P) === 1n)}`)
console.log(`proof          : t and s are ${SIZE} bytes each`)
console.log(`verify         : accepted=${yes(verify(y, proof, msg))}`)
console.log(`other message  : accepted=${yes(verify(y, proof, out))}`)
console.log(`other key      : accepted=${yes(verify(modpow(G, x + 1n, P), proof, msg))}`)
console.log(`tampered s     : accepted=${yes(verify(y, [proof[0], proof[1] + 1n], msg))}`)
console.log(`s + q          : accepted=${yes(verify(y, [proof[0], proof[1] + Q], msg))}`)
console.log(`t = 0          : accepted=${yes(verify(y, [0n, proof[1]], msg))}`)
console.log(`y = 1          : accepted=${yes(verify(1n, [1n, 0n], msg))}`)
const second = prove(x, out, r)
const c1 = challenge(y, proof[0], msg)
const c2 = challenge(y, second[0], out)
console.log(`one r twice    : secret recovered=${yes(extract(c1, proof[1], c2, second[1]) === x)}`)
const third = prove(x, out, randomScalar())
const c3 = challenge(y, third[0], out)
console.log(`fresh r each   : secret recovered=${yes(extract(c1, proof[1], c3, third[1]) === x)}`)
// @end
