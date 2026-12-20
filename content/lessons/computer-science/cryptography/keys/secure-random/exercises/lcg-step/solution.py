# The toy generator: next = (21 * state + 7) mod 100. Return the next state.
def lcg_step(state):
    return (21 * state + 7) % 100
