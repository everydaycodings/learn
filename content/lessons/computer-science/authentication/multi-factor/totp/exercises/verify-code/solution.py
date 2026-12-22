# Check a code the user typed. Try each step from now-window to now+window (a step is 30 seconds).
# A match at or below last_step was already used: answer "replay". A new match is "accepted". No match is "wrong".
# Given to you: hotp(key, counter), which makes the 6-digit code for one step, and same_text(a, b).
def verify_code(key, code, now, last_step, window):
    here = now // 30
    replay = False
    for step in range(here - window, here + window + 1):
        if not same_text(hotp(key, step), code):
            continue
        if step > last_step:
            return "accepted"
        replay = True
    return "replay" if replay else "wrong"
