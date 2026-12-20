# Diffie–Hellman on a tiny clock. For learning only: a prime this small is cracked in an instant.

# @step power
def mod_pow(base, exp, p):
    result = 1
    base %= p  # @note Work with the remainder from the start so numbers stay small.
    while exp:
        if exp & 1:  # @note If this binary digit of the exponent is 1, multiply the answer by the current square.
            result = result * base % p
        base = base * base % p  # @note Square the base: base, base², base⁴, base⁸ and so on, each time on the clock.
        exp >>= 1  # @note Move to the next binary digit of the exponent.
    return result
# @end

# @step publics
p, g = 23, 5  # @note Public and agreed in advance: the size of the clock and the base. Anyone may know them.
a = 6  # @note Alice's secret number. It never leaves her machine.
b = 15  # @note Bob's secret number. It never leaves his.
A = mod_pow(g, a, p)  # @note Alice sends 5⁶ on the clock of 23, which is 8.
B = mod_pow(g, b, p)  # @note Bob sends 5¹⁵ on the clock of 23, which is 19.
print(f"A={A} B={B}")
# @end

# @step shared
alice = mod_pow(B, a, p)  # @note Alice raises Bob's public value to her own secret.
bob = mod_pow(A, b, p)  # @note Bob raises Alice's public value to his own secret. (g^b)^a and (g^a)^b are both g^(a·b).
print(f"alice={alice} bob={bob}")
# @end

# @step eve
def discrete_log(g, target, p):
    x = 1
    for tries in range(1, p):  # @note Eve knows only p, g and A. She tries every power of g in turn.
        x = x * g % p
        if x == target:  # @note The first power that lands on A reveals the secret.
            return tries
    return None

print("eve found a =", discrete_log(g, A, p))
# @end
