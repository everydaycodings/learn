# c1 and c2 were locked with the same pad. Suppose message 1 contains `guess` starting at position `at`.
# Return the letters message 2 would then have at those positions. xor_messages is already defined for you.
def crib_guess(c1, c2, guess, at):
    leaked = xor_messages(c1, c2)
    return [leaked[at + i] ^ g for i, g in enumerate(guess)]
