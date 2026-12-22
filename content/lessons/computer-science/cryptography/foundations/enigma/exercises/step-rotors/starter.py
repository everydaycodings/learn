# Return the three window positions [left, middle, right] after one key press, with the double step.
# NOTCH is given above.
def step_rotors(pos):
    left, mid, right = pos
    return [left, mid, (right + 1) % 26]  # not finished: when do the middle and left rotors move?
