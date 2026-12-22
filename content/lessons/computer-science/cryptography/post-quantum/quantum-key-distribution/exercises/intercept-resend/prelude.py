# Given to you: the detector rule from the first exercise.
# measure(bit, prep_basis, meas_basis, flip) gives the photon's bit when the bases match, and the flip when they do not.
def measure(bit, prep_basis, meas_basis, flip):
    return bit if prep_basis == meas_basis else flip
