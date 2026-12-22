# Return the letter number (0 to 25) that lights up when the key c is pressed with the rotors at window positions pos (no plugboard).
# ROTORS, REFLECTOR, forward and backward are given above.
def press_key(c, pos):
    for i in (2, 1, 0):
        c = forward(c, ROTORS[i], pos[i])
    c = ALPHA.index(REFLECTOR[c])
    for i in (0, 1, 2):
        c = backward(c, ROTORS[i], pos[i])
    return c
