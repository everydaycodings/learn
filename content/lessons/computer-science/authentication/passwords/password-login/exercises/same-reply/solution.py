# What the page says after a sign-in attempt, given whether the name exists and whether the password was right.
def reply(user_exists, password_right):
    return "welcome" if user_exists and password_right else "wrong user or password"
