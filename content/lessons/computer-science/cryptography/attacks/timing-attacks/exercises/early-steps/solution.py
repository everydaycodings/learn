# Count the steps an early-exit compare takes: one per pair of characters looked at, stopping after the first pair that differs.
def early_steps(secret, guess):
    steps = 0
    for i in range(len(secret)):
        steps += 1
        if secret[i] != guess[i]:
            return steps
    return steps
