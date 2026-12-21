import base64, re

def decode_text(part):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", part):
        return None
    try:
        data = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
        if base64.urlsafe_b64encode(data).rstrip(b"=").decode() != part:
            return None
        return data.decode("utf-8")
    except ValueError:
        return None
