# Build the Clear Key license for these key IDs (hex) and session type: a JWK Set text with kty, k and kid for each key, then type. If any key ID is unknown, return "unknown-kid".
def build_license(kids_hex, type):
    keys = []
    for kid in kids_hex:
        if kid not in KEYS:
            return "unknown-kid"
        keys.append({"kty": "oct", "k": b64url_of_hex(KEYS[kid]), "kid": b64url_of_hex(kid)})
    return json.dumps({"keys": keys, "type": type}, separators=(",", ":"))
