# Say whether a Set-Cookie line carries a flag such as HttpOnly: the first piece is name=value, the rest are attributes.
def has_flag(set_cookie, flag):
    return flag.lower() in set_cookie.lower()  # not finished: should the name and value be searched too?
