# Say whether a Set-Cookie line carries a flag such as HttpOnly: the first piece is name=value, the rest are attributes.
def has_flag(set_cookie, flag):
    return any(p.strip().lower() == flag.lower() for p in set_cookie.split(";")[1:])
