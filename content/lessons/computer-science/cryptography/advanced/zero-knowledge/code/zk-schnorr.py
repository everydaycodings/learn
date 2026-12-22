# Schnorr's proof of knowing a secret, in a group of 11 elements, with every round checked by running it. Standard library only.
# The three messages and the check follow RFC 8235 section 2.2 (written there with r = v - a*c; here s = r + c*x). Real sizes come in level 4.
P, Q, G = 23, 11, 4  # p = 23 is prime, q = 11 divides p - 1, and g = 4 has order 11: 4^11 mod 23 = 1
X = 7  # the secret, which only the prover knows

# @step modpow
def modpow(base: int, exp: int, m: int) -> int:
    result = 1
    base %= m
    while exp > 0:
        if exp & 1:
            result = result * base % m  # @note A 1 bit in the exponent means this power of the base goes into the answer.
        base = base * base % m  # @note Square the base for the next bit: g, g^2, g^4, g^8 ...
        exp >>= 1
    return result
# @end

# @step prove
def commit(r: int) -> int:
    return modpow(G, r, P)  # @note Message 1: t = g^r. It hides r, because working r out from t is the hard problem.

def respond(r: int, c: int, x: int) -> int:
    return (r + c * x) % Q  # @note Message 3: s = r + c*x on a clock with q hours. r hides x, as a one-time pad hides a message.
# @end

# @step verify
def verify(y: int, t: int, c: int, s: int) -> bool:
    if not (0 <= c < Q and 0 <= s < Q):
        return False  # @note Without this range check, s + q would pass too: a second proof nobody made.
    if not (1 <= t < P and modpow(t, Q, P) == 1 and y != 1):
        return False  # @note The numbers must be members of the group of 11. A stray 0 or 5 is turned away before any maths.
    return modpow(G, s, P) == t * modpow(y, c, P) % P  # @note g^s = g^(r + c*x) = g^r * (g^x)^c = t * y^c. This is the whole check.
# @end

# @step simulate
def simulate(y: int, c: int, s: int) -> int:
    return modpow(G, s, P) * modpow(y, (Q - c) % Q, P) % P  # @note No secret. Pick c and s first, then t = g^s * y^(-c), so that the check holds. y^(-c) is y^(q - c), since y^q = 1.
# @end

# @step extract
def extract(c1: int, s1: int, c2: int, s2: int) -> int:
    return (s1 - s2) * modpow((c1 - c2) % Q, Q - 2, Q) % Q  # @note Same r, two challenges: s1 - s2 = (c1 - c2)*x. Divide by (c1 - c2), which on a prime clock means multiplying by its power q - 2.
# @end

# @step run
def yes(v: bool) -> str:
    return "true" if v else "false"

y = modpow(G, X, P)
print(f"group        : p={P} q={Q} g={G}")
print(f"public key   : y = g^x = {y}")
r, c = 5, 3
t = commit(r)
s = respond(r, c, X)
print(f"commit       : r={r} t=g^r={t}")
print(f"challenge    : c={c}")
print(f"response     : s=(r+c*x) mod q={s}")
print(f"check        : g^s={modpow(G, s, P)} t*y^c={t * modpow(y, c, P) % P} accepted={yes(verify(y, t, c, s))}")
print(f"all 121 pairs: {yes(all(verify(y, commit(a), b, respond(a, b, X)) for a in range(Q) for b in range(Q)))}")
t0 = simulate(y, 3, 9)
alive = [b for b in range(Q) if verify(y, t0, b, 9)]
print(f"cheater      : committed t={t0} and s=9 first, survives {len(alive)} of {Q} challenges: c={','.join(map(str, alive))}")
honest = {(commit(a), b, respond(a, b, X)) for a in range(Q) for b in range(Q)}
faked = {(simulate(y, b, a), b, a) for b in range(Q) for a in range(Q)}
print(f"simulator    : {len(faked)} transcripts, all accepted={yes(all(verify(y, *k) for k in faked))}, same set as honest={yes(faked == honest)}")
s2 = respond(r, 8, X)
print(f"r reused     : c=3 gives s={s}, c=8 gives s={s2}, recovered x={extract(3, s, 8, s2)}")
print(f"s + q        : accepted={yes(verify(y, t, c, s + Q))}")
# @end
