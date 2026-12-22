# Check a login answer. Return "unknown challenge" if the nonce was never issued, "already used" if it was spent, "bad response" if the answer is wrong, else "accepted".
# Answers are made as hmac_hex(secret, "example.com|" + user + "|" + nonce). hmac_hex and same_text are given above.
def check_login(secret, user, issued, used, nonce, response):
    return "accepted"  # not finished: three refusals come before the acceptance
