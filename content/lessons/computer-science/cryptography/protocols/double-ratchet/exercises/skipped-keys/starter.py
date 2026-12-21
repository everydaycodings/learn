# Find the key for message n, and keep the keys of messages we jumped over
# Given to you: chain_step(ck) returns [message key, next chain key].
# ck is the chain key for message number nr, the next one expected. skipped is a list of [number, key] pairs kept for late messages.
# Return [key, new chain key, new nr, new skipped list], or null when the message must be refused.
def take_key(ck, nr, n, skipped, max_skip):
    return None  # replace this
