# True when the two byte lists are identical. Do not return early: look at every byte, so the time does not depend on where they differ.
def same_tag(a, b):
    diff = 0
    # collect every difference here
    return False  # replace this
