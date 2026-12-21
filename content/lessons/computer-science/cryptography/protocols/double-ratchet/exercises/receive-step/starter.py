# Receive one message
# Given to you: take_key(ck, nr, n, skipped, max_skip) from the last exercise, and open_message(mk, n, ct), which returns the text or null when the check fails.
# state is [chain key, nr, skipped]. Return [text, new state], or [null, state] with the state exactly as it was when the message is refused.
def receive(state, n, ct, max_skip):
    return [None, state]  # replace this
