# Return the first day a purchase no longer plays, or -1 if it never stops. kind is "stream", "stored" or "free"; lastOnline is the last day the device asked the server (-1 never); ttl is the days one stored license lasts (0 no end).
def first_dark_day(kind, shutdown, last_online, ttl):
    if kind == "free":
        return -1
    if kind == "stream" or last_online < 0:
        return shutdown
    if ttl == 0:
        return -1
    return last_online + ttl  # not finished: what if that day comes before the server even closes?
