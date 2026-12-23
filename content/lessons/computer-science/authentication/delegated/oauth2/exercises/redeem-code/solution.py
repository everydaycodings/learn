# The token endpoint's checks on an authorization code, in this order. Return "used" if the code was used already, "expired" if now is at or after grant["expires"],
# "client" if the client_id differs, "redirect" if the redirect_uri differs, "pkce" if the verifier fails, else "ok". On "ok", also set grant["used"] to True.
# Given to you: verifier_ok(verifier, challenge). grant has client, redirect, challenge, expires, used. req has client_id, redirect_uri, code_verifier, now.
def redeem(grant, req):
    if grant["used"]:
        return "used"
    if req["now"] >= grant["expires"]:
        return "expired"
    if req["client_id"] != grant["client"]:
        return "client"
    if req["redirect_uri"] != grant["redirect"]:
        return "redirect"
    if not verifier_ok(req["code_verifier"], grant["challenge"]):
        return "pkce"
    grant["used"] = True
    return "ok"
