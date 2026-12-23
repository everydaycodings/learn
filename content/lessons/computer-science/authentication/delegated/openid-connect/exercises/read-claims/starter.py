# Return the claims of an ID token as a dict. This only reads the token: it does not check anything.
import json

def read_claims(token):
    return json.loads(b64url_to_text(token.split(".")[0]))  # not finished: which of the three parts holds the claims?
