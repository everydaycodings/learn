# Return the start time of every segment described by SegmentTimeline entries [t, d, r], where t may be null.
def timeline_times(entries):
    times, nxt = [], 0
    for t, d, r in entries:
        at = nxt if t is None else t
        for _ in range(r + 1):
            times.append(at)
            at += d
        nxt = at
    return times
