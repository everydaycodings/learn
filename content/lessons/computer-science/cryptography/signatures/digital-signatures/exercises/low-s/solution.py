# ECDSA signatures (r, s) and (r, 19 - s) are both valid. Return the "low" one: the smaller of s and 19 - s.
def low_s(s):
    return min(s, 19 - s)
