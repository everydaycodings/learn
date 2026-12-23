# Return the index of the highest rung whose bandwidth is at most throughput times margin, or 0 if none fits.
def pick_rung(ladder, throughput, margin):
    best = 0
    for rung, bandwidth in enumerate(ladder):
        if bandwidth <= throughput * margin:
            best = rung
    return best
