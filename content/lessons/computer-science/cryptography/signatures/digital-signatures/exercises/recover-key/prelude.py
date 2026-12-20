N = 19  # the order of G: every number here lives on a clock of 19
def inverse(a):  # the x with a * x = 1 on the clock of 19
    a %= N
    for x in range(1, N):
        if a * x % N == 1:
            return x
