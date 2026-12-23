# The token endpoint's checks on an authorization code, in this order. Return "used" if the code was used already, "expired" if now is at or after grant["expires"],
# "client" if the client_id differs, "redirect" if the redirect_uri differs, "pkce" if the verifier fails, else "ok". On "ok", also set grant["used"] to True.
# Given to you: verifier_ok(verifier, challenge). grant has client, redirect, challenge, expires, used. req has client_id, redirect_uri, code_verifier, now.
def redeem(grant, req):
    if grant["used"]:
        return "used"
    # not finished: expired, wrong client, wrong redirect, wrong verifier, and then mark the code used
    return "ok"
