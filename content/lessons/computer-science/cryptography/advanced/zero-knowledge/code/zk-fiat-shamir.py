# A non-interactive Schnorr proof of knowing a secret, in the 2048-bit group of RFC 3526 (group 14). Python standard library only.
# The challenge is made as RFC 8235 section 2.3 says: SHA-256 over g, t, y and the message, each with its length in front as 4 bytes.
import hashlib
import secrets

# @step group
P = int("".join("""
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
""".split()), 16)  # @note RFC 3526 section 3. A safe prime: p = 2q + 1 with q prime as well.
Q = (P - 1) // 2  # @note The prime order of the group we work in. Exponents live on a clock with q hours.
G = 2  # @note 2 is a square modulo p, because p is 7 modulo 8, so it generates the group of q elements and not a bigger one.
SIZE = 256  # bytes in a 2048-bit number
# @end

# @step random
def random_scalar() -> int:
    return secrets.randbelow(Q - 1) + 1  # @note The operating system's secure random numbers, uniform from 1 to q - 1. Never random.random(), and never a number made from the secret or the message.
# @end

# @step challenge
def challenge(y: int, t: int, message: bytes) -> int:
    h = hashlib.sha256()
    for item in (G.to_bytes(SIZE, "big"), t.to_bytes(SIZE, "big"), y.to_bytes(SIZE, "big"), message):
        h.update(len(item).to_bytes(4, "big"))  # @note The length goes first, so ab+c and a+bc cannot hash alike.
        h.update(item)  # @note g, t, y and the message are all inside the hash. Leave out t or y and anyone can forge a proof.
    return int.from_bytes(h.digest(), "big") % Q  # @note 256 bits, far below q, so no reduction happens. A cheater has 1 chance in 2^256.
# @end

# @step prove
def prove(x: int, message: bytes, r: int) -> tuple[int, int]:
    y = pow(G, x, P)
    t = pow(G, r, P)  # @note Message 1, made by the prover alone: t = g^r.
    c = challenge(y, t, message)  # @note Message 2 is a hash, so no verifier has to be online.
    return t, (r + c * x) % Q  # @note Message 3: s = r + c*x mod q.
# @end

# @step verify
def verify(y: int, proof: tuple[int, int], message: bytes) -> bool:
    t, s = proof
    for element in (y, t):
        if not (1 < element < P and pow(element, Q, P) == 1):
            return False  # @note Both must be members of the group of q elements, and not 0, 1 or a number outside it.
    if not 0 <= s < Q:
        return False  # @note s + q would otherwise give a second proof for the same statement.
    c = challenge(y, t, message)
    return pow(G, s, P) == t * pow(y, c, P) % P  # @note Same check as the toy: g^s = t * y^c.
# @end

# @step extract
def extract(c1: int, s1: int, c2: int, s2: int) -> int:
    return (s1 - s2) * pow(c1 - c2, -1, Q) % Q  # @note One r used twice: s1 - s2 = (c1 - c2)*x, so the secret comes out by one division.
# @end

# @step run
def yes(v: bool) -> str:
    return "true" if v else "false"

x = random_scalar()
y = pow(G, x, P)
msg = b"log me in"
r = random_scalar()
proof = prove(x, msg, r)
print(f"group          : RFC 3526 group 14, p has {P.bit_length()} bits, q has {Q.bit_length()} bits")
print(f"order of g     : g^q mod p = 1 is {yes(pow(G, Q, P) == 1)}")
print(f"proof          : t and s are {SIZE} bytes each")
print(f"verify         : accepted={yes(verify(y, proof, msg))}")
print(f"other message  : accepted={yes(verify(y, proof, b'log me out'))}")
print(f"other key      : accepted={yes(verify(pow(G, x + 1, P), proof, msg))}")
print(f"tampered s     : accepted={yes(verify(y, (proof[0], proof[1] + 1), msg))}")
print(f"s + q          : accepted={yes(verify(y, (proof[0], proof[1] + Q), msg))}")
print(f"t = 0          : accepted={yes(verify(y, (0, proof[1]), msg))}")
print(f"y = 1          : accepted={yes(verify(1, (1, 0), msg))}")
second = prove(x, b"log me out", r)
c1, c2 = challenge(y, proof[0], msg), challenge(y, second[0], b"log me out")
print(f"one r twice    : secret recovered={yes(extract(c1, proof[1], c2, second[1]) == x)}")
third = prove(x, b"log me out", random_scalar())
c3 = challenge(y, third[0], b"log me out")
print(f"fresh r each   : secret recovered={yes(extract(c1, proof[1], c3, third[1]) == x)}")
# @end
