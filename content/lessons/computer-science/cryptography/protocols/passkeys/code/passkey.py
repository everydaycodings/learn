# A small passkey-style login with Ed25519 and the `cryptography` package:  pip install cryptography
# The seeds are the private keys of RFC 8032 section 7.1, tests 1 and 2, so the public keys can be checked against the RFC. Real keys are made inside the device from a random generator.
# This is the idea in about sixty lines, not the WebAuthn byte format. The webauthn listing does the real format.
import hashlib
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

ORIGINS = ["https://shop.example"]  # the origins the server accepts: scheme, host and port, exact
raw = lambda k: k.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)

# @step key
ALICE = Ed25519PrivateKey.from_private_bytes(bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"))
MALLORY = Ed25519PrivateKey.from_private_bytes(bytes.fromhex("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb"))
DEVICE = {"shop.example": ALICE}  # @note The device keeps one key per site ID, and finds it by that ID alone. It has no key for sh0p.example, so it cannot sign for it.
ACCOUNTS = {"alice": raw(ALICE)}  # @note The server stores only the public key. Nothing in this table can sign.
print("alice public     :", raw(ALICE).hex())
# @end

# @step challenge
issued, count = {}, 0

def issue(now):
    global count
    count += 1
    c = hashlib.sha256(b"challenge %d" % count).digest()  # @note Fixed so every language prints the same. A real server uses 32 bytes from a secure random generator.
    issued[c] = {"used": False, "expires": now + 120}  # @note Each challenge is stored with a use flag and an expiry time.
    return c
# @end

# @step browser
def browser_allows(origin, rp_id):  # @note The browser, not the website, decides this. A page may only ask for its own domain, or a parent of it.
    host = origin.removeprefix("https://")
    return host == rp_id or host.endswith("." + rp_id)

def signed_message(rp_id, origin, challenge):
    return rp_id.encode() + b"|" + origin.encode() + b"|" + challenge  # @note The origin is part of what is signed. The browser writes it, so the website cannot choose it.
# @end

# @step device
def device_sign(origin, rp_id, challenge):
    if not browser_allows(origin, rp_id):
        return "browser refuses: %s does not fit %s" % (rp_id, origin)
    key = DEVICE.get(rp_id)
    if key is None:
        return "device: no passkey for %s" % rp_id
    return key.sign(signed_message(rp_id, origin, challenge))
# @end

# @step server
def server_check(user, origin, challenge, signature, now):
    record = issued.pop(challenge, None)  # @note pop removes the challenge whatever happens next, so a failed try cannot be repeated with the same one.
    if record is None:
        return "rejected: unknown or used challenge"
    if now >= record["expires"]:
        return "rejected: challenge expired"
    if origin not in ORIGINS:  # @note An exact match against a list, never "starts with" or "contains".
        return "rejected: origin not allowed"
    try:
        Ed25519PublicKey.from_public_bytes(ACCOUNTS[user]).verify(signature, signed_message("shop.example", origin, challenge))  # @note The server rebuilds the message from its own site ID, the origin it received and the challenge it issued.
    except InvalidSignature:
        return "rejected: bad signature"
    return "accepted"
# @end

# @step cases
def show(name, text):
    print("%-17s: %s" % (name, text))

c = issue(0)
sig = device_sign("https://shop.example", "shop.example", c)
show("genuine login", server_check("alice", "https://shop.example", c, sig, 1))
show("signature", sig.hex())
show("replayed login", server_check("alice", "https://shop.example", c, sig, 2))
show("lookalike page", device_sign("https://sh0p.example", "sh0p.example", issue(0)))
show("lookalike as shop", device_sign("https://sh0p.example", "shop.example", issue(0)))
c = issue(0)
fake_sig = ALICE.sign(signed_message("shop.example", "https://sh0p.example", c))
show("origin rewritten", server_check("alice", "https://shop.example", c, fake_sig, 1))
c = issue(0)
show("other user's key", server_check("alice", "https://shop.example", c, MALLORY.sign(signed_message("shop.example", "https://shop.example", c)), 1))
c = issue(0)
show("answered late", server_check("alice", "https://shop.example", c, device_sign("https://shop.example", "shop.example", c), 121))
# @end
