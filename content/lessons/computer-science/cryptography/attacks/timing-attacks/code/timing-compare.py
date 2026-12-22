# Compare a secret tag with a guess: the leaky way, the hand-written constant-time way, and the platform's tool. Prints step counts and results, never times.
# Python standard library only.
import hmac

SECRET = b"K7QZ"
GUESSES = [b"A7QZ", b"KXQZ", b"K7XZ", b"K7QX", b"K7QZ"]

# @step early-exit
def early_exit(a, b):
    steps = 0
    for x, y in zip(a, b):
        steps += 1
        if x != y:  # @note This branch depends on the secret: the loop ends as soon as a byte is wrong, so the work done tells how many leading bytes matched.
            return False, steps
    return len(a) == len(b), steps
# @end

# @step xor-accumulate
def xor_accumulate(a, b):
    diff = len(a) ^ len(b)  # @note Start from the length difference, so a tag that is a prefix of the other cannot pass.
    steps = 0
    for x, y in zip(a, b):
        diff |= x ^ y  # @note XOR is 0 only when the bytes match. OR keeps any difference. There is no branch on the data and every byte is visited.
        steps += 1
    return diff == 0, steps
# @end

# @step platform
def platform_equal(a, b):
    return hmac.compare_digest(a, b)  # @note The standard library's tool for exactly this job. Prefer it to your own loop.
# @end

# @step verify
def verify(secret, guess):
    if len(secret) != len(guess):  # @note The length of a tag is public (it is fixed by the algorithm), so returning early here leaks nothing new.
        return False
    return platform_equal(secret, guess)
# @end

def show(label, pairs):
    print(f"{label:<22}: " + " ".join(f"{g.decode()}={v}" for g, v in pairs))

def yes(v):
    return "yes" if v else "no"

show("early-exit steps", [(g, early_exit(SECRET, g)[1]) for g in GUESSES])
show("xor-accumulate steps", [(g, xor_accumulate(SECRET, g)[1]) for g in GUESSES])
show("xor-accumulate result", [(g, yes(xor_accumulate(SECRET, g)[0])) for g in GUESSES])
show("platform result", [(g, yes(platform_equal(SECRET, g))) for g in GUESSES])
show("verify, other lengths", [(g, yes(verify(SECRET, g))) for g in [b"K7Q", b"K7QZ0", b"K7QZ"]])
