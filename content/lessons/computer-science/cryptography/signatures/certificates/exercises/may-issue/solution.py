# May a certificate with this CA flag and path length issue another? `below` is how many CA certificates sit between it and the leaf.
# path_len is the most CAs allowed below it, or None for no limit.
def may_issue(ca, path_len, below):
    return ca and (path_len is None or below <= path_len)
