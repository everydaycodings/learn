# Check a webhook. The sender signed f"{timestamp}.{body}". Return "accepted", "bad signature" or "too old".
# Given to you: hmac_hex(secret, text) and same_text(a, b), a comparison that takes the same time wherever the texts differ.
def check_request(secret, body, timestamp, signature, now):
    return "accepted"  # replace this
