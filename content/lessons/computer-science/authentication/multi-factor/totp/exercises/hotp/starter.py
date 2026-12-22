# The one-time code for a counter: HMAC-SHA-1 of the counter's 8 bytes, truncated, cut to `digits` digits, with leading zeros kept.
# Given to you: to_bytes(text), hmac_sha1(key, message), counter_bytes(counter) and truncate(digest). key is plain ASCII text.
def hotp(key, counter, digits):
    digest = hmac_sha1(to_bytes(key), counter_bytes(counter))
    return ""  # not finished: truncate it, keep the last `digits` digits, and pad with zeros
