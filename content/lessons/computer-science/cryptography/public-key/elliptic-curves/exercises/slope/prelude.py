P, A = 17, 2  # the clock has 17 hours; A is the 2 in y^2 = x^3 + 2x + 2
def inverse(a):
    for x in range(1, P):
        if a * x % P == 1:
            return x
