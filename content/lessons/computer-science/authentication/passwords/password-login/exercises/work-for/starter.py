# Hash iterations one failed sign-in spends. stored is the account's cost, or None for a name that does not exist. current is today's cost.
# Every answer must be the same number, so no attempt is quicker than another.
def work_for(stored, current):
    if stored is None:
        return 0  # not finished: an unknown name must cost as much as a known one
    return stored
