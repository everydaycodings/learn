# Say whether a cookie may carry the name prefix __Host-: it needs Secure, Path=/ and no Domain. Names without the prefix have no such rule.
def host_prefix_ok(name, secure, path, domain):
    return secure and domain == ""  # not finished: the path, and names without the prefix
