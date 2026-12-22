# Return how many padding bytes a message of this length gets. Padding is always added, so the answer is 1 to 16.
def pad_length(length):
    return 16 - length % 16
