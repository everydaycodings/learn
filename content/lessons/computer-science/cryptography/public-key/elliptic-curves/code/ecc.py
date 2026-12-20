# Elliptic-curve points from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17).
P, A = 17, 2  # @note The clock has 17 hours (the prime p), and A is the "2x" in the curve's equation. The curve's constant b = 2 is never needed to add points.
G = (5, 1)  # @note The starting point. Everyone knows it. None will stand for the point at infinity.

# @step inverse
def inverse(a):
    for x in range(1, P):  # @note Try every number on the clock until one multiplies with a to give 1. Fine for 17, hopeless for a 256-bit prime.
        if a * x % P == 1:
            return x
# @end

# @step add
def add(p, q):
    if p is None:  # @note Infinity is the zero of this arithmetic: adding it changes nothing.
        return q
    if q is None:
        return p
    (x1, y1), (x2, y2) = p, q
    if x1 == x2 and (y1 + y2) % P == 0:  # @note A vertical line meets the curve nowhere else, so P + (-P) is the point at infinity.
        return None
    if p == q:
        slope = (3 * x1 * x1 + A) * inverse(2 * y1) % P  # @note Adding a point to itself uses the tangent line. Its slope comes from the curve's equation.
    else:
        slope = (y2 - y1) * inverse(x2 - x1) % P  # @note The slope of the line through two points: rise over run, with the division done as a modular inverse.
    x3 = (slope * slope - x1 - x2) % P  # @note The line crosses the curve a third time at this x. Python's % keeps the answer on the clock, even below zero.
    y3 = (slope * (x1 - x3) - y1) % P  # @note This is the reflection of the third crossing in the x-axis, folded into one formula.
    return (x3, y3)
# @end

# @step multiply
def multiply(k, p):
    result = None  # @note Start at the zero of the group.
    for bit in bin(k)[2:]:  # @note Walk the bits of k from the top. Each step doubles what we have, which is shifting the number left.
        result = add(result, result)
        if bit == "1":
            result = add(result, p)  # @note A 1 bit also adds the point once. About 2 additions per bit, so a 256-bit k needs under 512 of them, not 2^256.
    return result
# @end

def show(p):
    return "infinity" if p is None else f"({p[0]}, {p[1]})"

# @step demo
print("2G =", show(multiply(2, G)))
print("13G =", show(multiply(13, G)))
print("19G =", show(multiply(19, G)))  # @note 19 hops bring us back to infinity: the group has 19 points.
alice, bob = 5, 3  # @note The private keys. Tiny on purpose, so a computer can find them from the public points.
alice_pub, bob_pub = multiply(alice, G), multiply(bob, G)  # @note A public key is the generator hopped private-key times.
print("Alice 5G =", show(alice_pub))
print("Bob 3G =", show(bob_pub))
print("shared =", show(multiply(alice, bob_pub)))  # @note Alice hops Bob's public point 5 times. Bob would hop Alice's 3 times and land on the same point, 15G.
print("same   =", multiply(alice, bob_pub) == multiply(bob, alice_pub))
# @end
