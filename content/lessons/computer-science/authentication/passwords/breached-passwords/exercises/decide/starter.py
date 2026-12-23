# What to do with a breach count at "signup" or "login". A count of null means the check could not be made.
def decide(event, count):
    if count is None:
        return "accept, check again later"  # not finished: a count above 0, and the other events
    return "accept"
