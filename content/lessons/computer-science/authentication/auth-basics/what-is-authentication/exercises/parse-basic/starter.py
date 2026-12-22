# Read an HTTP Basic header such as "Basic YWxpY2U6..." and return [user, password], or None when it is not valid Basic. b64decode is given above.
def parse_basic(header):
    return None  # not finished: check the scheme, decode, then split user from password
