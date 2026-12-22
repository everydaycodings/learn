# Say whether a cookie may carry the name prefix __Host-: it needs Secure, Path=/ and no Domain. Names without the prefix have no such rule.
def host_prefix_ok(name, secure, path, domain):
    return not name.startswith("__Host-") or (secure and path == "/" and domain == "")
