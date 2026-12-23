# Validate an ID token the way OIDC Core 3.1.3.7 asks, in order. Return "accepted", or the first reason to refuse: "malformed", "algorithm", "unknown key", "bad signature", "wrong issuer", "wrong audience", "expired", "nonce mismatch".
import json

def validate(token, jwks, expect, now):
    parts = token.split(".")
    if len(parts) != 3:
        return "malformed"
    try:
        header, claims = json.loads(b64url_to_text(parts[0])), json.loads(b64url_to_text(parts[1]))
    except ValueError:
        return "malformed"
    if not isinstance(header, dict) or not isinstance(claims, dict):
        return "malformed"
    if header.get("alg") != "ES256":
        return "algorithm"
    key = next((k for k in jwks if k["kid"] == header.get("kid")), None)
    if key is None:
        return "unknown key"
    if not signature_ok(parts[0] + "." + parts[1], parts[2], key):
        return "bad signature"
    if claims.get("iss") != expect["iss"]:
        return "wrong issuer"
    aud = claims.get("aud")
    audiences = aud if isinstance(aud, list) else [aud]
    if not audiences or any(a != expect["aud"] for a in audiences) or claims.get("azp", expect["aud"]) != expect["aud"]:
        return "wrong audience"
    exp = claims.get("exp")
    if not isinstance(exp, int) or isinstance(exp, bool) or now >= exp + 30:
        return "expired"
    if expect["nonce"] is None or claims.get("nonce") != expect["nonce"]:
        return "nonce mismatch"
    return "accepted"
