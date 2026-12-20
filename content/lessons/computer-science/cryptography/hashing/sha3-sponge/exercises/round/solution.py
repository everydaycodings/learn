def keccak_round(state, ir):
    s = chi(rho_pi(theta(state)))
    return [hexlane(lane(h) ^ RC[ir]) if i == 0 else h for i, h in enumerate(s)]
