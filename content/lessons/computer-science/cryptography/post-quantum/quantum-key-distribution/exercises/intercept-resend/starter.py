# Eve measures Alice's photon in her own basis, sends a new photon in that basis, and Bob measures it. Return the bit Bob reads.
# measure is given above.
def intercept_resend(bit, a_basis, e_basis, b_basis, e_flip, b_flip):
    eve_bit = measure(bit, a_basis, e_basis, e_flip)
    return 0  # not finished: what does Bob measure, and in which basis was his photon prepared?
