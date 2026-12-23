# Turn standard base64 text into base64url without padding: swap the two characters that differ, and drop the = at the end.
def to_base64url(b64):
    return b64.replace("+", "-").replace("/", "_").rstrip("=")
