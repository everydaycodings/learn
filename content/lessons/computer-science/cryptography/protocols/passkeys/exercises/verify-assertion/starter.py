# Check one login. Return the name of the first check that fails, or "ok". In order:
#   "format" (fewer than 37 bytes of authenticator data, or client data that is not a JSON object), "type" (must be webauthn.get),
#   "challenge", "origin" (exactly one of allowed_origins), "rpIdHash" (first 32 bytes = SHA-256 of rp_id), "user present" (flags bit 0),
#   "user verified" (flags bit 2), "signature" (signature_ok is False), "counter" (see below).
# Counter, bytes 33 to 36, biggest byte first: if either it or stored_counter is not 0, it must be bigger than stored_counter.
# Given to you: sha256(bytes) and utf8(text). signature_ok is the result of the signature check, done elsewhere.
import json

def verify_assertion(client_data_json, auth_data, signature_ok, expected_challenge, allowed_origins, rp_id, stored_counter):
    return "ok"  # replace this
