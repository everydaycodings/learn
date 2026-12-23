# Given to you: b64url_decode returns the bytes of base64url text, or None if the text has padding, a wrong character or leftover bits.
import base64, json, re
def b64url_decode(s):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", s) or len(s) % 4 == 1:
        return None
    raw = base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
    return raw if base64.urlsafe_b64encode(raw).rstrip(b"=").decode() == s else None
