# What to do with a breach count at "signup" or "login". A count of null means the check could not be made.
def decide(event, count):
    if count is None:
        return "accept, check again later" if event == "signup" else "sign in"
    if count > 0:
        return "refuse: choose another" if event == "signup" else "sign in, then ask for a new password"
    return "accept" if event == "signup" else "sign in"
