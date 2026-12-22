# Return the prover's response s = r + c*x on a clock with q hours.
def respond(r, c, x, q):
    return (r + c * x) % q
