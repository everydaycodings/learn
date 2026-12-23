# Decide whether a request may run: reads are fine; anything else must not be cross-site and must not name another origin (an empty string means the browser sent no such header).
def origin_allowed(method, origin, fetch_site, base):
    return origin == "" or origin == base  # not finished: what about reads, and the fetch_site header?
