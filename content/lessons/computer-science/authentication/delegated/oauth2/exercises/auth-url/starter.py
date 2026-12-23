# The authorization URL: base, then ?, then these seven parameters in this order, joined by &, each value percent-encoded:
# response_type=code, client_id, redirect_uri, scope, state, code_challenge, code_challenge_method=S256.
# Given to you: quote(text, safe="") percent-encodes text.
from urllib.parse import quote

def authorize_url(base, client_id, redirect_uri, scope, state, challenge):
    params = [("response_type", "code"), ("client_id", client_id), ("redirect_uri", redirect_uri), ("scope", scope), ("state", state), ("code_challenge", challenge), ("code_challenge_method", "S256")]
    return base + "?" + "&".join(k + "=" + v for k, v in params)  # not finished: every value must be percent-encoded
