# The smallest x >= 1 with g to the power x equal to target, on the clock of p. -1 if there is none.
def discrete_log(g, target, p):
    power = 1
    for x in range(1, p):
        power = power * g % p
        if power == target:
            return x
    return -1
