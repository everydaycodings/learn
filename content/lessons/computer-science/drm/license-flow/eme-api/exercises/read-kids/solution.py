# Read the key IDs from "keyids" initialization data (or a request): JSON with a "kids" list of base64url text. Return them in hex, or [] if anything is wrong.
def read_kids(text):
    try:
        data = json.loads(text)
    except ValueError:
        return []
    if not isinstance(data, dict) or not isinstance(data.get("kids"), list):
        return []
    out = []
    for kid in data["kids"]:
        raw = b64url_decode(kid) if isinstance(kid, str) else None
        if raw is None or len(raw) != 16:
            return []
        out.append(raw.hex())
    return out
