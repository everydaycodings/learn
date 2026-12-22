# Write a counter as 8 bytes, the biggest byte first. 1 becomes [0, 0, 0, 0, 0, 0, 0, 1].
def counter_bytes(counter):
    return []  # not finished: peel off the last byte (counter % 256), then divide the rest by 256, eight times
