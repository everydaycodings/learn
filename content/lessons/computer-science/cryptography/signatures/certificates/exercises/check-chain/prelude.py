import hashlib
# Given: the toy signature check of the last lesson, on the curve y² = x³ + 2x + 2 on a clock of 17, with SHA-256 for the challenge.
# tbs(cert) is the certificate's text, and verify_signature(key, text, R, s) checks a signature made over that text. You do not need to read the rest.
P, A, N = 17, 2, 19
G = [5, 1]
def inverse(a, m):
    return next(x for x in range(1, m) if a * x % m == 1)
def add_pt(p, q):
    if p is None:
        return q
    if q is None:
        return p
    if p[0] == q[0] and (p[1] + q[1]) % P == 0:
        return None
    if p == q:
        m = (3 * p[0] * p[0] + A) * inverse(2 * p[1] % P, P) % P
    else:
        m = (q[1] - p[1]) * inverse((q[0] - p[0]) % P, P) % P
    x = (m * m - p[0] - q[0]) % P
    return [x, (m * (p[0] - x) - p[1]) % P]
def mul_pt(k, p):
    r = None
    for bit in bin(k)[2:]:
        r = add_pt(r, r)
        if bit == "1":
            r = add_pt(r, p)
    return r
def tbs(c):
    path = "none" if c["pathLen"] is None else c["pathLen"]
    ca = "true" if c["ca"] else "false"
    return "\n".join([f"subject={c['subject']}", "names=" + ",".join(c["names"]), f"key={c['key'][0]},{c['key'][1]}", f"issuer={c['issuer']}", f"from={c['from']}", f"to={c['to']}", f"ca={ca}", f"pathLen={path}"])
def verify_signature(key, text, R, s):
    e = int.from_bytes(hashlib.sha256(bytes([*R, *key]) + text.encode()).digest(), "big") % N
    return 0 <= s < N and mul_pt(s, G) == add_pt(R, mul_pt(e, key))

# Given, from the earlier exercises:
def valid_on(not_before, not_after, today):
    return not_before <= today <= not_after
def host_matches(pattern, host):
    p, h = pattern.lower().split("."), host.lower().split(".")
    if len(p) != len(h) or "" in p or "" in h:
        return False
    return all((i == 0 and label == "*") or label == h[i] for i, label in enumerate(p))
def signed_by(cert, issuer):
    return cert["issuer"] == issuer["subject"] and verify_signature(issuer["key"], tbs(cert), cert["R"], cert["s"])
def may_issue(ca, path_len, below):
    return ca and (path_len is None or below <= path_len)
