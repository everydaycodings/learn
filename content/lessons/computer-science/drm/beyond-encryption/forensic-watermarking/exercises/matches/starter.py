# Count the segments where the leak was readable (not "?") and shows the same letter as the session's own schedule.
def matches(leak, mine):
    n = 0
    for s in range(len(leak)):
        if leak[s] != "?":  # not finished: a readable segment counts only when it agrees with mine
            n += 1
    return n
