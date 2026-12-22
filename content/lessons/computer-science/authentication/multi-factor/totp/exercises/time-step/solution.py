# Which 30-second step of the clock is this moment in? unix is seconds since 1 January 1970.
def time_step(unix):
    return unix // 30
