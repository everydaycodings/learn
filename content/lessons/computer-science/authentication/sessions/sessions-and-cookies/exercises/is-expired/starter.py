# Say whether a session is over: 1800 s since last use (idle) or 28800 s since it was created (absolute).
def is_expired(created, seen, now, idle, absolute):
    return now - seen >= idle  # not finished: is the idle clock the only one?
