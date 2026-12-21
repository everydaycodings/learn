# Check the time claims of a payload (JSON text) at the moment `now`, forgiving `leeway` seconds of clock error.
# exp must be a whole number, or the answer is "bad exp". The token is "expired" when now >= exp + leeway.
# nbf is optional. If it is there it must be a whole number ("bad nbf"), and the token is "not yet valid" when now + leeway < nbf.
# Check exp first, then nbf. Return "ok" if everything passes.
import json

def check_times(payload, now, leeway):
    return "ok"  # replace this
