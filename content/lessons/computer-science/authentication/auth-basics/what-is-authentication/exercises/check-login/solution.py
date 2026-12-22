# Check a login answer. Return "unknown challenge" if the nonce was never issued, "already used" if it was spent, "bad response" if the answer is wrong, else "accepted".
# Answers are made as hmac_hex(secret, "example.com|" + user + "|" + nonce). hmac_hex and same_text are given above.
def check_login(secret, user, issued, used, nonce, response):
    if nonce not in issued:
        return "unknown challenge"
    if nonce in used:
        return "already used"
    expected = hmac_hex(secret, "example.com|" + user + "|" + nonce)
    if not same_text(expected, response):
        return "bad response"
    return "accepted"
