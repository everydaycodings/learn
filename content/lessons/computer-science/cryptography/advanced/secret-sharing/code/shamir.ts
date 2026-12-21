// Shamir's secret sharing over a prime field: secret 1234, any 3 of 5, prime 2087. Node built-ins only.
// The lesson's fixed polynomial is labelled below. Real splits take their numbers from crypto.getRandomValues, which asks the operating system.
const P = 2087
type Share = [number, number]

// @step field
function inverse(a: number, p: number): number {
  if (a % p === 0) throw new Error("zero has no inverse")
  let r = 1, b = a % p
  for (let e = p - 2; e > 0; e = Math.floor(e / 2)) {  // @note Square and multiply: a to the power p - 2 is the number that multiplies with a to give 1.
    if (e % 2) r = (r * b) % p
    b = (b * b) % p
  }
  return r
}

function evaluate(coefs: number[], x: number, p: number): number {
  let y = 0
  for (const c of [...coefs].reverse()) y = (y * x + c) % p  // @note Horner's rule: start from the highest power and fold one coefficient in at a time.
  return y
}
// @end

// @step split
function randomCoefs(k: number, p: number): number[] {
  const out: number[] = []
  const limit = Math.floor(65536 / p) * p  // @note Throw away draws above this line, so no value is likelier than another.
  while (out.length < k - 1) {
    const v = crypto.getRandomValues(new Uint16Array(1))[0]  // @note Operating system randomness. Never Math.random().
    if (v < limit) out.push(v % p)
  }
  return out
}

function split(secret: number, k: number, n: number, p: number, coefs: number[]): Share[] {
  if (!Number.isInteger(secret) || secret < 0 || secret >= p) throw new Error("secret out of range")
  if (k < 2) throw new Error("threshold below 2")
  if (k > n) throw new Error("threshold above shares")
  if (n >= p || coefs.length !== k - 1 || coefs.some((c) => c < 0 || c >= p)) throw new Error("bad numbers")
  const poly = [secret, ...coefs]  // @note The secret is the constant term, so it is the height at x = 0.
  return Array.from({ length: n }, (_, i) => [i + 1, evaluate(poly, i + 1, p)] as Share)  // @note Shares start at x = 1. Never hand out x = 0: that is the secret itself.
}
// @end

// @step combine
function combine(shares: Share[], k: number, p: number): number {
  if (shares.length === 0) throw new Error("no shares")
  if (shares.length < k) throw new Error("too few shares")
  const xs = shares.map(([x]) => x)
  if (xs.includes(0)) throw new Error("x is zero")
  if (new Set(xs).size !== xs.length) throw new Error("duplicate x")
  if (shares.some(([x, y]) => !(x > 0 && x < p && y >= 0 && y < p))) throw new Error("number out of range")
  let total = 0
  shares.forEach(([xi, yi], i) => {
    let num = 1, den = 1
    shares.forEach(([xj], j) => {
      if (i !== j) {
        num = (num * xj) % p  // @note The top of the weight: every other x, multiplied together.
        den = (den * (((xj - xi) % p + p) % p)) % p  // @note The bottom: how far each other x is from this one.
      }
    })
    total = (total + ((yi * num) % p) * inverse(den, p)) % p  // @note Weight times height, summed. This is the value of the curve at x = 0.
  })
  return total
}
// @end

const attempt = (f: () => unknown) => { try { return String(f()) } catch (e) { return `refused (${(e as Error).message})` } }
const groupsOf = (items: Share[], k: number): Share[][] => (k === 0 ? [[]] : items.flatMap((it, i) => groupsOf(items.slice(i + 1), k - 1).map((r) => [it, ...r])))

// @step demo
// the one curve s + a1 x + a2 x^2 through the shares at x = 1 and x = 2
const fit = (held: Share[], s: number, p: number): number[] => {
  const [[, y1], [, y2]] = held
  const a2 = ((((y2 - 2 * y1 + s) % p) + p) % p) * inverse(2, p) % p
  return [s, (((y1 - s - a2) % p) + p) % p, a2]
}

const lesson = [1234, 90, 55]  // the lesson's fixed polynomial: 1234 + 90x + 55x^2. Labelled test numbers, not random.
const shares = split(1234, 3, 5, P, lesson.slice(1))
console.log("prime 2087, secret 1234, any 3 of 5")
console.log("polynomial       : 1234 + 90x + 55x^2")
console.log("shares           :", shares.map(([x, y]) => `(${x},${y})`).join(" "))
console.log("shares 1 2 3     :", combine(shares.slice(0, 3), 3, P))
console.log("shares 2 4 5     :", combine([shares[1], shares[3], shares[4]], 3, P))
const groups = groupsOf(shares, 3).map((g) => combine(g, 3, P))
console.log(`all ${groups.length} groups    : ${groups.filter((v) => v === 1234).length} of ${groups.length} give 1234`)
console.log("two shares       :", attempt(() => combine(shares.slice(0, 2), 3, P)))
console.log("two, pretend k=2 :", combine(shares.slice(0, 2), 2, P), "(not 1234)")
const held = shares.slice(0, 2)
let fits = 0
for (let s = 0; s < P; s++) if (held.every(([x, y]) => evaluate(fit(held, s, P), x, P) === y)) fits++
console.log(`secrets that fit shares 1 and 2 : ${fits} of ${P}`)
console.log("curve for secret 1234 :", fit(held, 1234, P).join() === lesson.join() ? "yes" : "no")
console.log("curve for secret 500  : [" + fit(held, 500, P).join(", ") + "]")
const bad = [...shares]
bad[2] = [3, bad[2][1] + 1]
console.log("share 3 changed  :", combine(bad.slice(0, 3), 3, P), "(wrong, and nothing says so)")
console.log("empty list       :", attempt(() => combine([], 3, P)))
console.log("threshold 6 of 5 :", attempt(() => split(1234, 6, 5, P, [1, 1, 1, 1, 1])))
console.log("threshold 1      :", attempt(() => split(1234, 1, 5, P, [])))
console.log("secret 2087      :", attempt(() => split(2087, 3, 5, P, [1, 2])))
console.log("secret 0         :", combine(split(0, 3, 5, P, [7, 9]).slice(0, 3), 3, P))
console.log("duplicate x      :", attempt(() => combine([shares[0], shares[1], shares[1]], 3, P)))
console.log("x = 0            :", attempt(() => combine([[0, 1234], shares[0], shares[1]], 3, P)))
const fresh = split(1234, 3, 5, P, randomCoefs(3, P))
console.log("random split     : rebuilt", combine(fresh.slice(1, 4), 3, P), "| same shares as above:", JSON.stringify(fresh) === JSON.stringify(shares) ? "yes" : "no")
// @end
