# Return the letter number (0 to 25) that comes out of one rotor, given the letter number going in, the wiring and how far the rotor is turned.
# ALPHA is given above.
def through_rotor(c, wiring, offset):
    return (ALPHA.index(wiring[(c + offset) % 26]) - offset) % 26
