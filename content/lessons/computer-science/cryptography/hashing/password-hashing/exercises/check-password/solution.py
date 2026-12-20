# Return "too short", "on the blocklist" or "ok". The minimum is 15 characters. BLOCKLIST is given above.
def check_password(password):
    if len(password) < 15:
        return "too short"
    if password.lower() in BLOCKLIST:
        return "on the blocklist"
    return "ok"
