# Say whether a submitted token matches the one stored for the session. Refuse a missing or empty token, and compare without stopping at the first difference.
def check_token(expected, got):
    if got is None or got == "" or expected == "" or len(expected) != len(got):
        return False
    diff = 0
    for a, b in zip(expected, got):
        diff |= ord(a) ^ ord(b)
    return diff == 0
