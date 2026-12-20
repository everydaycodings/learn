# How far is b from row·s on the clock? A signed number from -48 to 48 (for q = 97): the short way round.
def residual(row, s, b, q):
    gap = (b - dot_mod(row, s, q)) % q
    return gap - q if gap > q / 2 else gap
