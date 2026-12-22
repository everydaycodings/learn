# Build a Set-Cookie header value: name=value, then Max-Age, Path=/, and each flag that is on, separated by "; ". same_site "" leaves SameSite out.
def set_cookie(name, value, max_age, secure, http_only, same_site):
    h = "%s=%s; Max-Age=%d; Path=/" % (name, value, max_age)
    if secure:
        h += "; Secure"
    if http_only:
        h += "; HttpOnly"
    if same_site:
        h += "; SameSite=" + same_site
    return h
