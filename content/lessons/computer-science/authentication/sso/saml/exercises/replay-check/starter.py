# Say whether this assertion ID was already used. seen maps each used ID to the time it can be forgotten. Return "replay" or "new".
def replay_check(seen, id, now):
    return "replay" if id in seen else "new"  # not finished: what about an entry whose time has passed?
