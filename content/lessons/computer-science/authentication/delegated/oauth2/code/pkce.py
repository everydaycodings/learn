# PKCE (RFC 7636) in small pieces: make a verifier and its challenge, build the authorization URL, and a server that issues a code once and checks the verifier. Standard library only.
import base64
import hashlib
import hmac
import re
from urllib.parse import quote


# @step verifier
def b64url(b):
    return base64.urlsafe_b64encode(bytes(b)).rstrip(b"=").decode()  # @note Base64url: the usual base64 with "-" for "+", "_" for "/" and no "=" padding at the end.


def challenge_of(verifier):
    return b64url(hashlib.sha256(verifier.encode()).digest())  # @note BASE64URL(SHA256(verifier)), method S256. The text is hashed as ASCII, not as the bytes it was made from.


VERIFIER_BYTES = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]
verifier = b64url(VERIFIER_BYTES)  # @note 32 bytes make 43 characters, the shortest verifier RFC 7636 allows.
challenge = challenge_of(verifier)
# @end


# @step url
def pct(s):
    return quote(s, safe="")  # @note Every value is percent-encoded, so the ":" and "/" inside redirect_uri cannot be mistaken for the URL's own.


def authorize_url(p):
    return "https://example.com/oauth/authorize?" + "&".join(f"{k}={pct(v)}" for k, v in p.items())
# @end


# @step server
grants = {}
counter = 0


def issue_code(client, redirect, chal):
    global counter
    counter += 1
    code = f"c_{counter}"  # @note Pretend-random. A real code is unguessable and short-lived.
    grants[code] = {"client": client, "redirect": redirect, "challenge": chal, "used": False}  # @note Bound to the client, the redirect URI and the challenge.
    return code


def redeem(code, client, redirect, verifier):
    g = grants.get(code)
    if g is None or g["used"]:
        return "invalid_grant"  # @note Unknown, or already used: the same answer, so it tells a guesser nothing.
    if client != g["client"] or redirect != g["redirect"]:
        return "invalid_grant"
    if not re.fullmatch(r"[A-Za-z0-9\-._~]{43,128}", verifier) or not hmac.compare_digest(challenge_of(verifier), g["challenge"]):
        return "invalid_grant"  # @note Length and alphabet first, then a comparison that does not stop at the first difference.
    g["used"] = True  # @note Only after everything passed.
    return "ok"
# @end


# @step run
REDIRECT = "https://printshop.example/callback"
print(f"verifier          : {verifier}")
print(f"challenge         : {challenge}")
print(f"matches RFC 7636  : {'yes' if challenge == 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM' else 'no'}")
print("authorize url     : " + authorize_url({"response_type": "code", "client_id": "printshop", "redirect_uri": REDIRECT, "scope": "photos:read photos:write", "state": "af0ifjsldkj", "code_challenge": challenge, "code_challenge_method": "S256"}))


def fresh():
    return issue_code("printshop", REDIRECT, challenge)


print(f"right verifier    : {redeem(fresh(), 'printshop', REDIRECT, verifier)}")
used = fresh()
redeem(used, "printshop", REDIRECT, verifier)
print(f"same code again   : {redeem(used, 'printshop', REDIRECT, verifier)}")
print(f"wrong verifier    : {redeem(fresh(), 'printshop', REDIRECT, b64url([x ^ 1 for x in VERIFIER_BYTES]))}")
print(f"no verifier       : {redeem(fresh(), 'printshop', REDIRECT, '')}")
print(f"too short         : {redeem(fresh(), 'printshop', REDIRECT, verifier[1:])}")
print(f"other redirect    : {redeem(fresh(), 'printshop', 'https://printshop.example.evil.example/cb', verifier)}")
print(f"other client      : {redeem(fresh(), 'photobook', REDIRECT, verifier)}")
print(f"plain method      : {redeem(issue_code('printshop', REDIRECT, verifier), 'printshop', REDIRECT, verifier)}")
# @end
