# Return x so that (a * x) mod 17 = 1. The answer is a number from 1 to 16.
def inverse(a):
    for x in range(1, P):
        if a * x % P == 1:
            return x
    return 0
