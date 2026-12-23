# Given to you: b64url_to_text(part) turns one base64url part of a token back into text.
import base64

def b64url_to_text(part):
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)).decode()
