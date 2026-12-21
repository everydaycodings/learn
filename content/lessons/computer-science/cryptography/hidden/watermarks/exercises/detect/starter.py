# Return the score z = S / sqrt(Q), rounded to 2 decimals, or 0 when Q is 0.
# S adds up (high-passed value times the pattern entry at the same pixel). Q adds up (high-passed value) squared.
# high_pass and correlate are written above. pattern has one entry per pixel, like pixels.
def detect(pixels, w, h, pattern):
    grain = high_pass(pixels, w, h)
    inner = []
    # TODO: put the pattern entry of every inner pixel in inner, in the same order as grain
    S = 0  # TODO
    Q = 0  # TODO
    return 0 if Q == 0 else round(S / Q ** 0.5, 2)
