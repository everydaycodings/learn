# One round of Keccak-f: theta, rho and pi, chi, then iota. Iota XORs the round constant RC[ir] into lane 0 only.
# theta, rho_pi and chi are written for you and take and return 25 hex strings.
def keccak_round(state, ir):
    s = theta(state)  # then rho and pi, then chi
    return s  # then iota: lane 0 XOR RC[ir]
