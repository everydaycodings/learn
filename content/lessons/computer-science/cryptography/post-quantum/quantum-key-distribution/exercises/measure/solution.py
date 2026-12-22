# Return the bit a detector reads: the photon's own bit when the bases match, otherwise the coin flip.
def measure(bit, prep_basis, meas_basis, flip):
    return bit if prep_basis == meas_basis else flip
