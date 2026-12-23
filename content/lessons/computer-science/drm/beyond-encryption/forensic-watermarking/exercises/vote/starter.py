# Count the readings that say A and the readings that say B (a question mark counts for neither). Return 1 if B has more, 0 if A has more, and -1 when they tie or nothing was read.
def vote(readings):
    a = readings.count("A")
    b = readings.count("B")
    return 1 if b > a else 0  # not finished: what if A and B are level, or nothing was read?
