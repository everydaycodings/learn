# Read an HTTP Basic header such as "Basic YWxpY2U6..." and return [user, password], or None when it is not valid Basic. b64decode is given above.
def parse_basic(header):
    if not header.startswith("Basic "):
        return None
    text = b64decode(header[6:])
    if text is None or ":" not in text:
        return None
    user, password = text.split(":", 1)
    return [user, password]
