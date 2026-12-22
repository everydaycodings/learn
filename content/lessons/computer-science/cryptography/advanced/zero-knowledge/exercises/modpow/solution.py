# Return base to the power exp, on a clock with m hours.
def modpow(base, exp, m):
    result = 1
    for _ in range(exp):
        result = result * base % m
    return result
