# Say whether a submitted token matches the one stored for the session. Refuse a missing or empty token, and compare without stopping at the first difference.
def check_token(expected, got):
    if got is None:
        return False
    return expected == got  # not finished: empty tokens, and compare every character
