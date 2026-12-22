# A classical simulation of BB84 on an ordinary computer. There is no quantum hardware here: a "photon" is two numbers (bit, basis)
# and the quantum rule is a coin. Same seed, same output. Standard library only.
SEED = 20261240
PHOTONS = 2000
SAMPLE = 200  # kept bits Alice and Bob read out loud to each other, and then throw away
LIMIT = 110  # abort above 110 per thousand (11%)


# @step rng
def make_rng(seed):
    state = [seed & 0xFFFFFFFF]

    def coin():
        x = state[0]
        x ^= (x << 13) & 0xFFFFFFFF  # @note Marsaglia's xorshift32: three shift-and-XOR moves on a 32-bit number. Fine for a simulation, never for keys.
        x ^= x >> 17
        x ^= (x << 5) & 0xFFFFFFFF
        state[0] = x
        return x >> 31  # @note Keep the top bit: one fair coin per call.
    return coin
# @end


# @step measure
def measure(bit, prep_basis, meas_basis, flip):
    return bit if prep_basis == meas_basis else flip  # @note Right basis: the bit comes out. Wrong basis: the photon gives a coin flip and the old bit is gone.
# @end


# @step run
def run(eve):
    coin = make_rng(SEED)
    alice, bob = [], []
    for _ in range(PHOTONS):
        a_bit, a_basis, e_basis, b_basis, e_flip, b_flip = [coin() for _ in range(6)]  # @note Six draws every time, so Eve on or off sees the very same photons.
        bit, basis = a_bit, a_basis
        if eve:
            bit = measure(bit, basis, e_basis, e_flip)  # @note Eve measures, in a basis she guesses.
            basis = e_basis  # @note She resends a new photon in the basis she used.
        got = measure(bit, basis, b_basis, b_flip)
        if a_basis == b_basis:  # @note Sifting: Alice and Bob announce bases (never bits) and keep the positions where they match.
            alice.append(a_bit)
            bob.append(got)
    return alice, bob
# @end


# @step check
def decide(alice, bob):
    errors = sum(1 for i in range(SAMPLE) if alice[i] != bob[i])  # @note Compare the first SAMPLE kept bits out loud. These bits are now public and are dropped.
    pm = errors * 1000 // SAMPLE
    verdict = "keep" if pm <= LIMIT else "abort"  # @note Above the limit, assume someone listened and throw everything away.
    return f"sample errors {errors} of {SAMPLE} ({pm // 10}.{pm % 10}%): {verdict}"
# @end


for eve in (False, True):
    alice, bob = run(eve)
    errors = sum(1 for a, b in zip(alice, bob) if a != b)
    pm = errors * 1000 // len(alice)
    print(f"{'with Eve   ' if eve else 'without Eve'}: kept {len(alice)} of {PHOTONS}, wrong {errors} ({pm // 10}.{pm % 10}%)")
    print(f"              {decide(alice, bob)}")
