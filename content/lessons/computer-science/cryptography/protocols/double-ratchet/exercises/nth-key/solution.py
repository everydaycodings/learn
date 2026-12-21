# The message key for message number n
# Given to you: chain_step(ck), which returns [message key, next chain key]. Message numbers start at 0.
def message_key(ck, n):
    for _ in range(n):
        ck = chain_step(ck)[1]
    return chain_step(ck)[0]
