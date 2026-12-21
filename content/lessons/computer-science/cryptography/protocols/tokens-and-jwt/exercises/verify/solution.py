# Verify a token with the key, at the moment `now`, for the service named `audience`. Return "accepted" or "rejected: <reason>".
# Check in this order, and stop at the first failure:
#   exactly 3 parts, and the header and signature parts must be valid base64url ........ "rejected: malformed"
#   the header's alg must be exactly "HS256" ............................................ "rejected: algorithm"
#   the signature must equal the HMAC-SHA-256 of "header.payload" (the two parts as written) ... "rejected: bad signature"
#   only now read the payload (not valid JSON, or not an object ... "rejected: malformed")
#   exp must be a whole number ......................................................... "rejected: bad exp"
#   now must be before exp ............................................................. "rejected: expired"
#   aud must equal the audience ........................................................ "rejected: wrong audience"
import json

def verify_token(token, key, now, audience):
    parts = token.split(".")
    if len(parts) != 3:
        return "rejected: malformed"
    header_text = decode_text(parts[0])
    given = base64url_decode(parts[2])
    if header_text is None or given is None:
        return "rejected: malformed"
    try:
        header = json.loads(header_text)
    except (ValueError, RecursionError):
        return "rejected: malformed"
    if not isinstance(header, dict):
        return "rejected: malformed"
    if header.get("alg") != "HS256":
        return "rejected: algorithm"

    expected = hmac_sha256(utf8(key), utf8(parts[0] + "." + parts[1]))
    if not same_bytes(expected, given):
        return "rejected: bad signature"

    payload_text = decode_text(parts[1])
    try:
        claims = json.loads(payload_text or "")
    except (ValueError, RecursionError):
        return "rejected: malformed"
    if not isinstance(claims, dict):
        return "rejected: malformed"
    if type(claims.get("exp")) is not int:
        return "rejected: bad exp"
    if now >= claims["exp"]:
        return "rejected: expired"
    if claims.get("aud") != audience:
        return "rejected: wrong audience"
    return "accepted"
