# Shamir's secret sharing over a prime field: secret 1234, any 3 of 5, prime 2087. Standard library only.
# The lesson's fixed polynomial is labelled below. Real splits take their numbers from secrets.randbelow, which asks the operating system.
import secrets
from itertools import combinations

P = 2087

# @step field
def inverse(a, p):
    if a % p == 0:
        raise ValueError("zero has no inverse")
    return pow(a, p - 2, p)  # @note On a clock of prime size p, a to the power p - 2 is the number that multiplies with a to give 1.

def evaluate(coefs, x, p):
    y = 0
    for c in reversed(coefs):  # @note Horner's rule: start from the highest power and fold one coefficient in at a time.
        y = (y * x + c) % p
    return y
# @end

# @step split
def random_coefs(k, p):
    return [secrets.randbelow(p) for _ in range(k - 1)]  # @note Operating system randomness, with no value likelier than another. Never random.random().

def split(secret, k, n, p, coefs):
    if not 0 <= secret < p:
        raise ValueError("secret out of range")
    if k < 2:
        raise ValueError("threshold below 2")
    if k > n:
        raise ValueError("threshold above shares")
    if n >= p or len(coefs) != k - 1 or not all(0 <= c < p for c in coefs):
        raise ValueError("bad numbers")
    poly = [secret] + coefs  # @note The secret is the constant term, so it is the height at x = 0.
    return [(x, evaluate(poly, x, p)) for x in range(1, n + 1)]  # @note Shares start at x = 1. Never hand out x = 0: that is the secret itself.
# @end

# @step combine
def combine(shares, k, p):
    if not shares:
        raise ValueError("no shares")
    if len(shares) < k:
        raise ValueError("too few shares")
    xs = [x for x, _ in shares]
    if 0 in xs:
        raise ValueError("x is zero")
    if len(set(xs)) != len(xs):
        raise ValueError("duplicate x")
    if any(not 0 < x < p for x in xs) or any(not 0 <= y < p for _, y in shares):
        raise ValueError("number out of range")
    total = 0
    for i, (xi, yi) in enumerate(shares):
        num, den = 1, 1
        for j, (xj, _) in enumerate(shares):
            if i != j:
                num = num * xj % p  # @note The top of the weight: every other x, multiplied together.
                den = den * (xj - xi) % p  # @note The bottom: how far each other x is from this one.
        total = (total + yi * num * inverse(den, p)) % p  # @note Weight times height, summed. This is the value of the curve at x = 0.
    return total
# @end

def attempt(f):
    try:
        return str(f())
    except ValueError as e:
        return f"refused ({e})"

# @step demo
def fit(held, s, p):  # the one curve s + a1 x + a2 x^2 through the shares at x = 1 and x = 2
    (_, y1), (_, y2) = held
    a2 = (y2 - 2 * y1 + s) * inverse(2, p) % p
    return [s, (y1 - s - a2) % p, a2]

lesson = [1234, 90, 55]  # the lesson's fixed polynomial: 1234 + 90x + 55x^2. Labelled test numbers, not random.
shares = split(1234, 3, 5, P, lesson[1:])
print("prime 2087, secret 1234, any 3 of 5")
print("polynomial       : 1234 + 90x + 55x^2")
print("shares           :", " ".join(f"({x},{y})" for x, y in shares))
print("shares 1 2 3     :", combine(shares[0:3], 3, P))
print("shares 2 4 5     :", combine([shares[1], shares[3], shares[4]], 3, P))
groups = [combine(list(g), 3, P) for g in combinations(shares, 3)]
print(f"all {len(groups)} groups    : {groups.count(1234)} of {len(groups)} give 1234")
print("two shares       :", attempt(lambda: combine(shares[:2], 3, P)))
print("two, pretend k=2 :", combine(shares[:2], 2, P), "(not 1234)")
held = shares[:2]
fits = sum(all(evaluate(fit(held, s, P), x, P) == y for x, y in held) for s in range(P))
print(f"secrets that fit shares 1 and 2 : {fits} of {P}")
print("curve for secret 1234 :", "yes" if fit(held, 1234, P) == lesson else "no")
print("curve for secret 500  :", fit(held, 500, P))
bad = list(shares)
bad[2] = (3, bad[2][1] + 1)
print("share 3 changed  :", combine(bad[0:3], 3, P), "(wrong, and nothing says so)")
print("empty list       :", attempt(lambda: combine([], 3, P)))
print("threshold 6 of 5 :", attempt(lambda: split(1234, 6, 5, P, [1] * 5)))
print("threshold 1      :", attempt(lambda: split(1234, 1, 5, P, [])))
print("secret 2087      :", attempt(lambda: split(2087, 3, 5, P, [1, 2])))
print("secret 0         :", combine(split(0, 3, 5, P, [7, 9])[:3], 3, P))
print("duplicate x      :", attempt(lambda: combine([shares[0], shares[1], shares[1]], 3, P)))
print("x = 0            :", attempt(lambda: combine([(0, 1234), shares[0], shares[1]], 3, P)))
fresh = split(1234, 3, 5, P, random_coefs(3, P))
print("random split     : rebuilt", combine(fresh[1:4], 3, P), "| same shares as above:", "yes" if fresh == shares else "no")
# @end
