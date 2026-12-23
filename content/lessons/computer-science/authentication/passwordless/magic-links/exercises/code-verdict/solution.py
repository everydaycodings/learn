# A code allows 5 wrong guesses. tries is how many wrong guesses were made before this one, and right says whether this guess is correct.
# Answer "locked" if tries is already 5 or more (even for the right code), "ok" if right, "wrong, locked" on the fifth wrong guess, else "wrong, N left".
def code_verdict(tries, right):
    if tries >= 5:
        return "locked"
    if right:
        return "ok"
    return "wrong, locked" if tries + 1 >= 5 else f"wrong, {5 - tries - 1} left"
