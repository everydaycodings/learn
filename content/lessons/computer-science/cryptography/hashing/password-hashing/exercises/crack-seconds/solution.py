# Average seconds to find a random password: alphabet is how many different characters, length how many are chosen, rate the guesses per second.
def crack_seconds(alphabet, length, rate):
    return alphabet ** length / 2 / rate
