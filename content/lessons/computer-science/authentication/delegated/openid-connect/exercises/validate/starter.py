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
    # not finished: find the key whose kid is in the header ("unknown key"), check the signature, then iss, aud (and azp), exp (30 seconds of leeway) and the nonce, in that order
    return "accepted"
