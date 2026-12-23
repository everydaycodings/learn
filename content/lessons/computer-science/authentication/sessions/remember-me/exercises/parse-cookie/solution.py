# Return [selector, validator] for a well-formed cookie value, or None. A selector is 12 lowercase hex characters and a validator is 64, with one colon between.
import re

def parse_cookie(value):
    if not re.fullmatch(r"[0-9a-f]{12}:[0-9a-f]{64}", value):
        return None
    return value.split(":")
