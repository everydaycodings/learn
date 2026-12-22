# Count the factors in a login: how many different kinds of proof were used. KIND is given above.
def factor_count(proofs):
    return len({KIND[p] for p in proofs})
