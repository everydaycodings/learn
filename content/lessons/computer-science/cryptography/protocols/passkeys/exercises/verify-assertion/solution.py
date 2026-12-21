# Check one login. Return the name of the first check that fails, or "ok". In order:
#   "format" (fewer than 37 bytes of authenticator data, or client data that is not a JSON object), "type" (must be webauthn.get),
#   "challenge", "origin" (exactly one of allowed_origins), "rpIdHash" (first 32 bytes = SHA-256 of rp_id), "user present" (flags bit 0),
#   "user verified" (flags bit 2), "signature" (signature_ok is False), "counter" (see below).
# Counter, bytes 33 to 36, biggest byte first: if either it or stored_counter is not 0, it must be bigger than stored_counter.
# Given to you: sha256(bytes) and utf8(text). signature_ok is the result of the signature check, done elsewhere.
import json

def verify_assertion(client_data_json, auth_data, signature_ok, expected_challenge, allowed_origins, rp_id, stored_counter):
    try:
        c = json.loads(client_data_json)
    except ValueError:
        c = None
    if not isinstance(c, dict) or len(auth_data) < 37:
        return "format"
    if c.get("type") != "webauthn.get":
        return "type"
    if c.get("challenge") != expected_challenge:
        return "challenge"
    if c.get("origin") not in allowed_origins:
        return "origin"
    if auth_data[:32] != sha256(utf8(rp_id)):
        return "rpIdHash"
    if not auth_data[32] & 1:
        return "user present"
    if not auth_data[32] & 4:
        return "user verified"
    if not signature_ok:
        return "signature"
    counter = ((auth_data[33] * 256 + auth_data[34]) * 256 + auth_data[35]) * 256 + auth_data[36]
    if (counter != 0 or stored_counter != 0) and counter <= stored_counter:
        return "counter"
    return "ok"
