# Build the Clear Key license request text: JSON with "kids" (each key ID in base64url) and then "type", with no spaces.
def request_body(kids_hex, type):
    return json.dumps({"kids": [b64url_of_hex(k) for k in kids_hex], "type": type}, separators=(",", ":"))
