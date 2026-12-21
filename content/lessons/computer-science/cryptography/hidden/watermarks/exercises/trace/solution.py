# Return the numbers (places in the list) of every pattern whose score is above the limit, smallest first.
# detect is written above.
def trace(pixels, w, h, patterns, limit):
    accused = []
    for id in range(len(patterns)):
        if detect(pixels, w, h, patterns[id]) > limit:
            accused.append(id)
    return accused
