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
    return "ok"  # not finished: refuse an algorithm that is not HS256, then a wrong signature, then read the claims and check them
