# Return the three window positions [left, middle, right] after one key press, with the double step.
# NOTCH is given above.
def step_rotors(pos):
    left, mid, right = pos
    mid_on_notch = mid == NOTCH[1]
    right_on_notch = right == NOTCH[2]
    return [(left + 1) % 26 if mid_on_notch else left, (mid + 1) % 26 if mid_on_notch or right_on_notch else mid, (right + 1) % 26]
