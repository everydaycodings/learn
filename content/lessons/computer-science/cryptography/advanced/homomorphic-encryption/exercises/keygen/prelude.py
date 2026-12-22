# Given to you: gcd(a, b) is the biggest number that divides both a and b.
def gcd(a, b):
    while b:
        a, b = b, a % b
    return a
