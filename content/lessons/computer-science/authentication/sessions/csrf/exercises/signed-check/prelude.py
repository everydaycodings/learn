# Given to you: same_text(a, b) compares two strings without stopping at the first difference.
# expected_tag is what the server computed itself: the HMAC of alice's session id and the random part of the submitted token.
import hmac

def same_text(a, b):
    return hmac.compare_digest(a.encode(), b.encode())
