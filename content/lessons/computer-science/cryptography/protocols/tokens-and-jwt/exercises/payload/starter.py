# Return the payload of a token as text, or "malformed". Reading is not trusting: do not check the signature here.
# A token is three parts joined by dots. Given to you: decode_text(part), the text a part holds, or None if the part is not valid.
def payload_text(token):
    return "malformed"  # replace this
