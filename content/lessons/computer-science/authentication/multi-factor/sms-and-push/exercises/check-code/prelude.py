import hashlib
import hmac as _hmac

SERVER_KEY = bytes.fromhex("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47")

# The stored form of a code: a keyed hash of "user:code", as hex text.
def hash_code(user, code):
    return _hmac.new(SERVER_KEY, f"{user}:{code}".encode(), hashlib.sha256).hexdigest()
