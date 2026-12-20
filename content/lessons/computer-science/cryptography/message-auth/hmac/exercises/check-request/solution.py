# Check a webhook. The sender signed f"{timestamp}.{body}". Return "accepted", "bad signature" or "too old".
# Given to you: hmac_hex(secret, text) and same_text(a, b), a comparison that takes the same time wherever the texts differ.
def check_request(secret, body, timestamp, signature, now):
    expected = hmac_hex(secret, f"{timestamp}.{body}")
    if not same_text(expected, signature):
        return "bad signature"
    if abs(now - timestamp) > 300:
        return "too old"
    return "accepted"
