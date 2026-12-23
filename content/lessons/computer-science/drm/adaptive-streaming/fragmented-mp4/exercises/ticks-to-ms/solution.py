# Return the time in whole milliseconds (rounded down) for a count of ticks, at a timescale of ticks per second.
def ticks_to_ms(ticks, timescale):
    return ticks * 1000 // timescale
