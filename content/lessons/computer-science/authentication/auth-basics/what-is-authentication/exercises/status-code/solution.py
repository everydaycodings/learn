# Return the HTTP status for a request: 401 if the caller is not authenticated, 403 if authenticated but not allowed, otherwise 200.
def status_for(authenticated, allowed):
    if not authenticated:
        return 401
    return 200 if allowed else 403
