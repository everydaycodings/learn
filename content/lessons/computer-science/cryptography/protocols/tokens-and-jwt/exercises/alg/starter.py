# Check the header part of a token. Return "malformed" if it is not base64url holding a JSON object,
# "algorithm" if its "alg" is anything but exactly the allowed one, and "ok" otherwise.
# Given to you: decode_text(part), the text a part holds, or None if the part is not valid.
import json

def check_header(header_part, allowed):
    return "ok"  # replace this
