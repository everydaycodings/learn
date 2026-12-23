# Count the segments where the leak was readable (not "?") and shows the same letter as the session's own schedule.
def matches(leak, mine):
    n = 0
    for s in range(len(leak)):
        if leak[s] != "?" and leak[s] == mine[s]:
            n += 1
    return n
