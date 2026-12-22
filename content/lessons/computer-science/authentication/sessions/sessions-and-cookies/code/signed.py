# A signed cookie with no store: the value carries the user and an expiry, and an HMAC tag from a server key proves nobody changed them.
# Python standard library only. The key is a demo value: a real one is 32 random bytes kept out of the code.
import hashlib
import hmac
import re

KEY = b"example.com demo key, not a secret"


# @step sign
def sign(user, expires):
    body = "%s.%d" % (user, expires)  # @note What the cookie says: who, and until when (seconds on the server's clock).
    tag = hmac.new(KEY, body.encode(), hashlib.sha256).hexdigest()  # @note HMAC-SHA-256 of the body with the server's key. Only someone with the key can make a tag that fits.
    return body + "." + tag
# @end


# @step verify
def verify(value, now):
    parts = value.rsplit(".", 2)  # @note Split from the right: the tag is the last piece and the expiry the one before, so a dot inside a name cannot confuse it.
    if len(parts) != 3 or parts[0] == "":
        return "none (malformed)"
    user, expires, tag = parts
    if not re.fullmatch(r"[0-9]+", expires) or not re.fullmatch(r"[0-9a-f]{64}", tag):
        return "none (malformed)"
    want = hmac.new(KEY, (user + "." + expires).encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(want, tag):
        return "none (tampered)"  # @note Compare in constant time, and before looking at anything else in the cookie.
    if now >= int(expires):
        return "none (expired)"  # @note A valid tag does not make an old cookie good. The expiry is inside the signed part, so it cannot be moved.
    return user
# @end


cookie = sign("alice", 28800)
print("cookie              : " + cookie)
print("t=100               : " + verify(cookie, 100))
print("t=28799             : " + verify(cookie, 28799))
print("t=28800             : " + verify(cookie, 28800))
print("alice changed to bob: " + verify(cookie.replace("alice", "bob"), 100))
print("expiry moved on     : " + verify(cookie.replace(".28800.", ".99999."), 100))
print("tag cut short       : " + verify(cookie[:-2], 100))
print("no tag at all       : " + verify("alice.28800", 100))
print("after logout, t=200 : " + verify(cookie, 200) + " (nothing on the server can say no before the expiry)")
