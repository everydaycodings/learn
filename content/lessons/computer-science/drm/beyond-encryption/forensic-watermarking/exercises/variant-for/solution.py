# Return "A" when the frame bit for segment s is 0 and "B" when it is 1. Segment s carries frame bit s mod the frame length.
def variant_for(frame, s):
    return "B" if frame[s % len(frame)] else "A"
