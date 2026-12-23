# Given to you: b64url_of_hex turns a key ID written in hex into base64url text.
import base64, json
def b64url_of_hex(h):
    return base64.urlsafe_b64encode(bytes.fromhex(h)).rstrip(b"=").decode()
