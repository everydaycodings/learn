# Given to you: powmod(base, exponent, modulus) works out base to the power exponent, remainder modulus, without ever making a huge number.
def powmod(base, exponent, modulus):
    result = 1
    base %= modulus
    while exponent > 0:
        if exponent & 1:
            result = result * base % modulus
        base = base * base % modulus
        exponent >>= 1
    return result
