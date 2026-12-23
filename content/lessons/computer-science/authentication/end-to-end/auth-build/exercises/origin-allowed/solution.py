# Decide whether a request may run: reads are fine; anything else must not be cross-site and must not name another origin (an empty string means the browser sent no such header).
def origin_allowed(method, origin, fetch_site, base):
    if method in ("GET", "HEAD", "OPTIONS"):
        return True
    if fetch_site not in ("", "same-origin", "none"):
        return False
    return origin == "" or origin == base
