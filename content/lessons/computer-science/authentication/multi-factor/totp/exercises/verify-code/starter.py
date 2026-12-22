# Check a code the user typed. Try each step from now-window to now+window (a step is 30 seconds).
# A match at or below last_step was already used: answer "replay". A new match is "accepted". No match is "wrong".
# Given to you: hotp(key, counter), which makes the 6-digit code for one step, and same_text(a, b).
def verify_code(key, code, now, last_step, window):
    here = now // 30
    return "wrong"  # not finished: loop over the steps, compare, and refuse steps that are not newer than last_step
