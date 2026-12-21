# A certificate chain checked from scratch, with the toy signature of the last lesson. It is a toy: with 19 points anyone can find a private key.
# Run with: python3 chain.py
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
    for bit in bin(k)[2:]:  # @note Double and add, from the top bit of k.
        result = add(result, result)
        if bit == "1":
            result = add(result, p)
    return result
# @end

# @step certs
# A certificate is its fields plus a signature (R, s) made by its issuer.
def cert(subject, names, key, issuer, start, end, ca, path_len, sig):
    return dict(subject=subject, names=names, key=key, issuer=issuer, start=start, end=end, ca=ca, path_len=path_len, sig=sig)

root = cert("Example Root CA", [], (13, 10), "Example Root CA", "2025-01-01", "2045-01-01", True, None, ((16, 13), 6))
issuing = cert("Example Issuing CA", [], (0, 6), "Example Root CA", "2025-06-01", "2035-06-01", True, 0, ((3, 1), 15))
bank = cert("bank.example", ["bank.example", "www.bank.example"], (16, 4), "Example Issuing CA", "2026-12-10", "2027-03-10", False, None, ((13, 10), 18))
mallory = cert("Mallory Root CA", [], (3, 1), "Mallory Root CA", "2025-01-01", "2045-01-01", True, None, ((9, 16), 18))
forged = cert("shop.example", ["shop.example"], (3, 1), "bank.example", "2026-12-10", "2027-03-10", False, None, ((9, 1), 3))

def tbs(c):  # @note "To be signed": every field as one text, in a fixed order. Whatever is not in this text is not protected.
    return "\n".join([
        "subject=" + c["subject"],
        "names=" + ",".join(c["names"]),
        f"key={c['key'][0]},{c['key'][1]}",
        "issuer=" + c["issuer"],
        "from=" + c["start"],
        "to=" + c["end"],
        "ca=" + ("true" if c["ca"] else "false"),
        "pathLen=" + ("none" if c["path_len"] is None else str(c["path_len"])),
    ])
# @end

# @step signature
def fold(digest, m):
    acc = 0
    for byte in digest:
        acc = (acc * 256 + byte) % m  # @note Reads the 32 hash bytes as one big number and keeps it on a clock of m.
    return acc

def signed_by(c, issuer):
    R, s = c["sig"]
    Q = issuer["key"]  # @note The check uses the issuer's public key, taken from the issuer's own certificate.
    e = fold(hashlib.sha256(bytes([*R, *Q]) + tbs(c).encode()).digest(), N)  # @note The same challenge as the last lesson, but the message is the certificate's text.
    return 0 <= s < N and multiply(s, G) == add(R, multiply(e, Q))  # @note s times G equals R plus e times Q, or the signature is refused.
# @end

# @step names
def host_matches(pattern, host):
    p, h = pattern.lower().split("."), host.lower().split(".")
    if len(p) != len(h) or "" in p or "" in h:  # @note A wildcard stands for exactly one label, so the lengths must agree, and no label may be empty.
        return False
    return all((i == 0 and a == "*") or a == b for i, (a, b) in enumerate(zip(p, h)))  # @note Only the whole leftmost label can be a star.
# @end

# @step chain
def check(chain, host, today, store):
    """chain[0] is the leaf, then the intermediates the server sent. Returns "ok" or the name of the first check that failed."""
    if not any(host_matches(n, host) for n in chain[0]["names"]):
        return "name"
    anchors = [r for r in store if r["subject"] == chain[-1]["issuer"]]  # @note The root is not sent. Look it up in the store by the name the last certificate gives as its issuer.
    path = chain + anchors[:1]
    for i, c in enumerate(path):
        if not c["start"] <= today <= c["end"]:  # @note Dates in YYYY-MM-DD order compare correctly as text. Both ends are inclusive.
            return "dates"
        if i + 1 == len(path):
            break
        up = path[i + 1]
        if c["issuer"] != up["subject"]:
            return "issuer"
        if not signed_by(c, up):
            return "signature"
        if not up["ca"]:  # @note Without this line, anyone with a certificate could issue certificates.
            return "ca"
        if up["path_len"] is not None and i > up["path_len"]:  # @note i is how many CA certificates sit between the issuer and the leaf.
            return "pathLen"
    return "ok" if anchors else "trust"
# @end

# @step demo
TODAY = "2026-12-21"
sent = [bank, issuing]
cases = [
    ("bank.example on 2026-12-21", sent, "bank.example", TODAY, [root]),
    ("wrong name (evil.example)", sent, "evil.example", TODAY, [root]),
    ("expired (2027-03-11)", sent, "bank.example", "2027-03-11", [root]),
    ("unknown root (Mallory Root CA)", sent, "bank.example", TODAY, [mallory]),
    ("edited end date", [{**bank, "end": "2040-01-01"}, issuing], "bank.example", TODAY, [root]),  # @note One field changed after signing. The signature covers it, so the check fails.
    ("leaf used as CA (shop.example)", [forged, bank, issuing], "shop.example", TODAY, [root]),  # @note shop.example's certificate was signed by the bank's leaf key. The signature is genuine, and the CA flag still stops it.
]
for label, chain, host, today, store in cases:
    verdict = check(chain, host, today, store)
    print(f"{label:<32}: " + ("accepted" if verdict == "ok" else "rejected: " + verdict))
# @end
