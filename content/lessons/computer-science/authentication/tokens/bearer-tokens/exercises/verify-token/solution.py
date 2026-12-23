# Check a token and say why not: "empty token", "malformed", "algorithm", "bad signature", then the claims result, or "ok".
# Order matters: the algorithm and the signature are checked before the payload is read at all.
# Given to you: decode_part(part), signature_of(text, key), same_text(a, b) and check_claims(exp, aud, now, want).
def verify_token(token, key, now, want):
    if token == "":
        return "empty token"
    parts = token.split(".")
    if len(parts) != 3:
        return "malformed"
    header = decode_part(parts[0])
    if header is None:
        return "malformed"
    if header.get("alg") != "HS256":
        return "algorithm"
    if not same_text(signature_of(parts[0] + "." + parts[1], key), parts[2]):
        return "bad signature"
    claims = decode_part(parts[1])
    if claims is None:
        return "malformed"
    return check_claims(claims.get("exp"), claims.get("aud"), now, want)
