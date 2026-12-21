# Does a name in the certificate (the pattern) cover the site the user asked for (the host)?
# A pattern may start with "*." and that star stands for exactly one label. Capital letters do not matter.
def host_matches(pattern, host):
    p, h = pattern.lower().split("."), host.lower().split(".")
    if len(p) != len(h) or "" in p or "" in h:
        return False
    return all((i == 0 and label == "*") or label == h[i] for i, label in enumerate(p))
