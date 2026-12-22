// Schnorr's proof of knowing a secret, in a group of 11 elements, with every round checked by running it. Node built-ins only.
// The three messages and the check follow RFC 8235 section 2.2 (written there with r = v - a*c; here s = r + c*x). Real sizes come in level 4.
const P = 23, Q = 11, G = 4 // p = 23 is prime, q = 11 divides p - 1, and g = 4 has order 11: 4^11 mod 23 = 1
const X = 7 // the secret, which only the prover knows

// @step modpow
function modpow(base: number, exp: number, m: number): number {
  let result = 1
  base %= m
  while (exp > 0) {
    if (exp & 1) result = (result * base) % m // @note A 1 bit in the exponent means this power of the base goes into the answer.
    base = (base * base) % m // @note Square the base for the next bit: g, g^2, g^4, g^8 ...
    exp >>= 1
  }
  return result
}
// @end

// @step prove
const commit = (r: number): number => modpow(G, r, P) // @note Message 1: t = g^r. It hides r, because working r out from t is the hard problem.
const respond = (r: number, c: number, x: number): number => (r + c * x) % Q // @note Message 3: s = r + c*x on a clock with q hours. r hides x, as a one-time pad hides a message.
// @end

// @step verify
function verify(y: number, t: number, c: number, s: number): boolean {
  if (!(c >= 0 && c < Q && s >= 0 && s < Q)) return false // @note Without this range check, s + q would pass too: a second proof nobody made.
  if (!(t >= 1 && t < P && modpow(t, Q, P) === 1 && y !== 1)) return false // @note The numbers must be members of the group of 11. A stray 0 or 5 is turned away before any maths.
  return modpow(G, s, P) === (t * modpow(y, c, P)) % P // @note g^s = g^(r + c*x) = g^r * (g^x)^c = t * y^c. This is the whole check.
}
// @end

// @step simulate
const simulate = (y: number, c: number, s: number): number =>
  (modpow(G, s, P) * modpow(y, (Q - c) % Q, P)) % P // @note No secret. Pick c and s first, then t = g^s * y^(-c), so that the check holds. y^(-c) is y^(q - c), since y^q = 1.
// @end

// @step extract
const extract = (c1: number, s1: number, c2: number, s2: number): number =>
  (((s1 - s2 + Q) % Q) * modpow((c1 - c2 + Q) % Q, Q - 2, Q)) % Q // @note Same r, two challenges: s1 - s2 = (c1 - c2)*x. Divide by (c1 - c2), which on a prime clock means multiplying by its power q - 2.
// @end

// @step run
const yes = (v: boolean): string => (v ? "true" : "false")
const range = [...Array(Q).keys()]

const y = modpow(G, X, P)
console.log(`group        : p=${P} q=${Q} g=${G}`)
console.log(`public key   : y = g^x = ${y}`)
const r = 5, c = 3
const t = commit(r)
const s = respond(r, c, X)
console.log(`commit       : r=${r} t=g^r=${t}`)
console.log(`challenge    : c=${c}`)
console.log(`response     : s=(r+c*x) mod q=${s}`)
console.log(`check        : g^s=${modpow(G, s, P)} t*y^c=${(t * modpow(y, c, P)) % P} accepted=${yes(verify(y, t, c, s))}`)
console.log(`all 121 pairs: ${yes(range.every((a) => range.every((b) => verify(y, commit(a), b, respond(a, b, X)))))}`)
const t0 = simulate(y, 3, 9)
const alive = range.filter((b) => verify(y, t0, b, 9))
console.log(`cheater      : committed t=${t0} and s=9 first, survives ${alive.length} of ${Q} challenges: c=${alive.join(",")}`)
const honest = new Set(range.flatMap((a) => range.map((b) => [commit(a), b, respond(a, b, X)].join())))
const faked = new Set(range.flatMap((b) => range.map((a) => [simulate(y, b, a), b, a].join())))
const accepted = [...faked].every((k) => { const [tt, cc, ss] = k.split(",").map(Number); return verify(y, tt, cc, ss) })
console.log(`simulator    : ${faked.size} transcripts, all accepted=${yes(accepted)}, same set as honest=${yes(faked.size === honest.size && [...faked].every((k) => honest.has(k)))}`)
const s2 = respond(r, 8, X)
console.log(`r reused     : c=3 gives s=${s}, c=8 gives s=${s2}, recovered x=${extract(3, s, 8, s2)}`)
console.log(`s + q        : accepted=${yes(verify(y, t, c, s + Q))}`)
// @end
