# The biggest whole number that divides both a and b. For 12 and 8 it is 4.
def gcd(a, b):
    while b:
        a, b = b, a % b
    return a
