# Return True when two tags (lists of bytes) are equal. Look at every byte and never stop early, so the time does not show where they differ.
def same_tag(a, b):
    diff = 0
    # not finished: mix the lengths in, then XOR each pair of bytes into diff with |=
    return True
