# Given to you: KEYS maps a key ID (hex) to its content key (hex). b64url_of_hex turns hex into base64url text.
import base64, json
KEYS = {"7c745cac571cf7d74128e25c83c9a84e": "8a2f2a112c8b2bb32350df1dc6e93ae1"}
def b64url_of_hex(h):
    return base64.urlsafe_b64encode(bytes.fromhex(h)).rstrip(b"=").decode()
