# Signing and verifying a webhook with Python's standard library.
import hashlib
import hmac

SECRET = b"key-4f9a2c"  # In production this comes from a secrets manager, never from source code.
TOLERANCE = 300  # seconds a request may be old or early

# @step sign
def sign(secret, timestamp, body):
    signed = f"{timestamp}.".encode() + body  # @note The timestamp is part of what is signed, so an attacker cannot change it without breaking the signature.
    return hmac.new(secret, signed, hashlib.sha256).hexdigest()  # @note The library does the HMAC. Never write your own in production.
# @end

def verify(secret, body, timestamp, signature, now):
    # @step check
    expected = sign(secret, timestamp, body)  # @note Make the signature again from exactly the bytes that arrived.
    if not hmac.compare_digest(expected, signature):  # @note A comparison that takes the same time wherever the two differ. A plain == could leak how many leading characters were right.
        return "rejected: bad signature"
    # @end
    # @step age
    if abs(now - timestamp) > TOLERANCE:  # @note A genuine, correctly signed request can still be a copy sent again later. Reject anything too old.
        return "rejected: too old"
    return "accepted"
    # @end

# @step demo
body = b"pay=100&to=alice"
t = 1700000000
sig = sign(SECRET, t, body)
print("signature :", sig)
print("fresh     :", verify(SECRET, body, t, sig, t + 60))
print("tampered  :", verify(SECRET, b"pay=900&to=alice", t, sig, t + 60))  # @note The body changed, so the signature no longer fits.
print("replayed  :", verify(SECRET, body, t, sig, t + 3600))  # @note The same genuine request an hour later. The signature is fine, the age is not.
# @end
