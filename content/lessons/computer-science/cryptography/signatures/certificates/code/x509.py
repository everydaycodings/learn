# Real X.509 verification with the cryptography library (43 or newer). Run with: python3 x509.py
import datetime
from cryptography import x509
from cryptography.x509.verification import PolicyBuilder, Store, VerificationError

# @step certs
# Five test certificates, made once with ECDSA P-256 and pasted in. Nothing here is secret: certificates are public.
ROOT = b"""-----BEGIN CERTIFICATE-----
MIIBhjCCASygAwIBAgIBATAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD
VQQDDA9FeGFtcGxlIFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQj
AK3GYG+bb8SKgkWsUwj8Nf94C3Lahn1bkoLsRpYS3sBcwBRmHkW70eR9RVRyU3Db
Bpx6vSzpO7EGymPAw7Ruo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBR2
jXbgs32c454vRYijOV9mYlQ4kTAfBgNVHSMEGDAWgBR2jXbgs32c454vRYijOV9m
YlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgJqARPCRag1Yu
Tqykx9SuA6bGKRvfugnFuKr7HywvzpoCIQDKyIyiUZr+t2nKLMVAO4WfBXoeVrX/
4vj/998aIVQzQg==
-----END CERTIFICATE-----
"""  # @note A self-signed root, valid 2026 to 2046. Verifiers hold it in a trust store.
ISSUING = b"""-----BEGIN CERTIFICATE-----
MIIBjDCCATKgAwIBAgIBAjAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNMzYwMTAxMDAwMDAwWjAdMRswGQYD
VQQDDBJFeGFtcGxlIElzc3VpbmcgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNC
AARxo6ptuKpJw/ENUpX4kP//uaAysYh1kVefdw5DP94LYt16865i78UFJoKchPyx
ju4ARMnlIKYdmh8z4FZZJtt0o2YwZDASBgNVHRMBAf8ECDAGAQH/AgEAMB0GA1Ud
DgQWBBQu4sjpwj0uNqTMD5moNd5v4m+mrDAfBgNVHSMEGDAWgBR2jXbgs32c454v
RYijOV9mYlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIhAP0A
YHifHmcRbsYjOQLNnYIgvJKyqg2VzabQUI+5Rd+IAiAe8JF/g9k4MVGqhbbj3Z6I
wvpOYOGSpcbsSaxhMz1Otw==
-----END CERTIFICATE-----
"""  # @note The intermediate: CA:TRUE, path length 0, signed by the root.
BANK = b"""-----BEGIN CERTIFICATE-----
MIIBxDCCAWugAwIBAgIBAzAKBggqhkjOPQQDAjAdMRswGQYDVQQDDBJFeGFtcGxl
IElzc3VpbmcgQ0EwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUw
EwYDVQQDDAxiYW5rLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASV
3yeL4wGXm2VyzLy8k29uw+IJLDd1tB45FejbkG8bAi1G/qeDhZ8mCRPkjYBG+9jz
bMqWdGfVEivBc1Sz6u1fo4GhMIGeMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFA4M
fRW4zzNvXvomfQNxWuckwMPQMB8GA1UdIwQYMBaAFC7iyOnCPS42pMwPmag13m/i
b6asMA4GA1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATApBgNVHREE
IjAgggxiYW5rLmV4YW1wbGWCEHd3dy5iYW5rLmV4YW1wbGUwCgYIKoZIzj0EAwID
RwAwRAIgOODSZGwauNk/S4WT/d3fiTxv8xCz3l4QrOMZnpiVs0oCIDYsrzK9atKG
28nqrXyksUgsiUPhwDcYHJE7TKWnLNkE
-----END CERTIFICATE-----
"""  # @note The leaf for bank.example and www.bank.example. CA:FALSE, valid 90 days from 2026-12-10.
MALLORY = b"""-----BEGIN CERTIFICATE-----
MIIBhjCCASygAwIBAgIBBDAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9NYWxsb3J5
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD
VQQDDA9NYWxsb3J5IFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQu
LNkOPsj3igcuzdQQwS47q3X3JqeISQh1nqYQ4uBSy0MN2ldFmdlMuNnK7YQq9ylN
dq7z9Ym04i5juC6NYGToo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBRl
Tt5ZdNFzeBE6yB5z9aYRPtW82zAfBgNVHSMEGDAWgBRlTt5ZdNFzeBE6yB5z9aYR
PtW82zAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgYr9AI0xPQxuK
TdBNfx+fScv0SqfHJKQfgfF7LjutsMQCIQCcn/j8cLNewmANV55NfXeBiWwBwxcK
DqYiuap5R6Ku2Q==
-----END CERTIFICATE-----
"""  # @note Someone else's self-signed root. Nobody trusts it.
SHOP = b"""-----BEGIN CERTIFICATE-----
MIIBrjCCAVOgAwIBAgIBBTAKBggqhkjOPQQDAjAXMRUwEwYDVQQDDAxiYW5rLmV4
YW1wbGUwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUwEwYDVQQD
DAxzaG9wLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATG7FzGKjtr
kMLcjin7++BUibGtLAW462auvGstzSG6EEVi4IzOZJaG6vJI3uvM7C5ZgcgV78oU
7bzm6t0mGRp+o4GPMIGMMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFF+BpQ/KVXdN
boEFBrGP+feHg1pGMB8GA1UdIwQYMBaAFA4MfRW4zzNvXvomfQNxWuckwMPQMA4G
A1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATAXBgNVHREEEDAOggxz
aG9wLmV4YW1wbGUwCgYIKoZIzj0EAwIDSQAwRgIhAP5UgqKXJw7x5FvTmWlEl86q
V1s18EbWIJgYYS6wslcAAiEAgC6YvUOPdSUKiJ/3miCSc0ub4Fljvtc/a4L+MWKC
gdU=
-----END CERTIFICATE-----
"""  # @note A certificate for shop.example, signed with the bank's leaf key. The leaf is not a CA, so it must be refused.
load = x509.load_pem_x509_certificate
root, issuing, bank, mallory, shop = (load(p) for p in (ROOT, ISSUING, BANK, MALLORY, SHOP))
# @end

# @step verify
def accepts(chain, host, roots, when):
    policy = PolicyBuilder().store(Store(roots)).time(when)  # @note The trust store, and the clock. A fixed time keeps this listing from breaking when the dates pass.
    verifier = policy.build_server_verifier(x509.DNSName(host))  # @note A server verifier: it also requires the name to match, and the server-authentication purpose.
    try:
        verifier.verify(chain[0], chain[1:])  # @note The leaf, then the untrusted intermediates the server sent. The library builds the path and runs every check.
        return True
    except VerificationError:
        return False
# @end

# @step demo
now = datetime.datetime(2026, 12, 21, 12, 0, 0)  # @note A fixed "today", in UTC.
late = datetime.datetime(2027, 3, 11, 12, 0, 0)  # @note One day after the leaf's last valid day.
sent = [bank, issuing]
cases = [
    ("bank.example on 2026-12-21", accepts(sent, "bank.example", [root], now)),
    ("wrong name (evil.example)", accepts(sent, "evil.example", [root], now)),
    ("expired (2027-03-11)", accepts(sent, "bank.example", [root], late)),
    ("unknown root (Mallory Root CA)", accepts(sent, "bank.example", [mallory], now)),
    ("leaf used as CA (shop.example)", accepts([shop, bank, issuing], "shop.example", [root], now)),
]
for label, ok in cases:
    print(f"{label:<32}: {'accepted' if ok else 'rejected'}")
# @end
