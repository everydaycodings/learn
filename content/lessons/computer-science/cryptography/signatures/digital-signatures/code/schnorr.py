# A Schnorr signature from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17), whose generator G = (5, 1) has order 19.
import hashlib

P, A, N = 17, 2, 19  # @note The clock of 17 hours, the 2 in the curve's equation, and the order: 19 hops from G bring you back to zero.
G = (5, 1)

# @step curve
def inverse(a, m):
    for x in range(1, m):  # @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
        if a * x % m == 1:
            return x

def add(p, q):
    if p is None:  # @note None stands for the point at infinity, the zero of this arithmetic.
        return q
    if q is None:
        return p
    (x1, y1), (x2, y2) = p, q
    if x1 == x2 and (y1 + y2) % P == 0:
        return None
    if p == q:
        slope = (3 * x1 * x1 + A) * inverse(2 * y1, P) % P
    else:
        slope = (y2 - y1) * inverse(x2 - x1, P) % P
    x3 = (slope * slope - x1 - x2) % P
    return (x3, (slope * (x1 - x3) - y1) % P)

def multiply(k, p):
    result = None
    for bit in bin(k)[2:]:  # @note Double and add, from the top bit of k. This is the multiplication of the elliptic-curves lesson.
        result = add(result, result)
        if bit == "1":
            result = add(result, p)
    return result
# @end

# @step challenge
def fold(digest, m):
    acc = 0
    for byte in digest:
        acc = (acc * 256 + byte) % m  # @note Reads the 32 hash bytes as one big number and keeps it on a clock of m. Every language can do this loop.
    return acc

def challenge(R, Q, message):
    data = bytes([*R, *Q]) + message.encode()  # @note The hash covers three things: the commitment R, the public key Q and the message.
    return fold(hashlib.sha256(data).digest(), N)  # @note The result is a number from 0 to 18: the challenge e.
# @end

# @step sign
def sign(d, message):
    k = fold(hashlib.sha256(bytes([d]) + message.encode()).digest(), N - 1) + 1  # @note The nonce k, from 1 to 18. It comes from the key and the message, so the same message always gets the same k. It must never repeat for different messages.
    R = multiply(k, G)  # @note Commit: R = k times G. R can be shown to everyone, because nobody can count the hops back to k.
    e = challenge(R, multiply(d, G), message)  # @note Challenge: a hash nobody can steer, because it needs R, and R is fixed already.
    s = (k + e * d) % N  # @note Respond: k plus e times the private key, on a clock of 19. Without d, nobody can make this.
    return k, R, e, s
# @end

# @step verify
def verify(Q, message, R, s):
    if R is None or not 0 <= s < N:  # @note Refuse a signature that is out of range before computing anything.
        return False
    e = challenge(R, Q, message)  # @note The verifier recomputes the challenge from what it received. It uses no secret.
    return multiply(s, G) == add(R, multiply(e, Q))  # @note s times G is (k + e*d) times G, which is R + e times Q. Both sides are points anyone can compute.
# @end

def show(p):
    return "infinity" if p is None else f"({p[0]}, {p[1]})"

# @step demo
d = 9  # @note The private key. Tiny on purpose: the whole group has 19 points.
Q = multiply(d, G)
message = "pay Bob 5"
k, R, e, s = sign(d, message)
print("public key  Q = 9G =", show(Q))
print("nonce       k =", k)
print("commit      R = kG =", show(R))
print("challenge   e =", e)
print("response    s =", s)
print("check       sG =", show(multiply(s, G)), " R + eQ =", show(add(R, multiply(e, Q))))
print("genuine message :", verify(Q, message, R, s))
print("changed message :", verify(Q, "pay Bob 50", R, s))  # @note One more character gives another challenge, and the equation no longer holds.
print("changed s       :", verify(Q, message, R, s + 1))
print("wrong key       :", verify(multiply(4, G), message, R, s))
# @end
