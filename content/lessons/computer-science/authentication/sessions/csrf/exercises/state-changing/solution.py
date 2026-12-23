# Say whether a request method may change something on the server: anything except GET, HEAD, OPTIONS and TRACE.
def is_state_changing(method):
    return method not in ("GET", "HEAD", "OPTIONS", "TRACE")
