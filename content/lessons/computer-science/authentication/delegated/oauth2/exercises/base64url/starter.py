# Write bytes as base64url text without padding: the usual base64 with "-" for "+", "_" for "/", and no "=" at the end.
# Given to you: base64.b64encode(bytes) writes bytes as ordinary base64 (as bytes, so call .decode() on it).
import base64

def base64url(data):
    return base64.b64encode(bytes(data)).decode()  # not finished: which three things differ between base64 and base64url?
