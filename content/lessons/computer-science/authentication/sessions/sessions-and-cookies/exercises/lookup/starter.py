# Return the user behind an id, or None when the id is no session: wrong shape, unknown, idle for idle seconds or more, or older than absolute seconds.
def lookup(rows, id, now, idle, absolute):
    row = rows.get(id)
    if row is None:
        return None
    user, created, seen = row
    return user  # not finished: the shape check first, then both clocks
