# True when every audience in the token is our client id, and azp (if the token has one) is our client id too.
def audience_ok(claims, client):
    aud = claims.get("aud")
    audiences = aud if isinstance(aud, list) else [aud]
    return len(audiences) > 0 and all(a == client for a in audiences) and claims.get("azp", client) == client
