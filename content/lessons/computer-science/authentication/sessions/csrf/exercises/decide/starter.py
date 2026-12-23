# Should the server let this request through? Missing headers are None. Safe methods pass. Then Sec-Fetch-Site decides when it is there,
# else the Origin must be the app's origin, else the Referer must be. With none of them, refuse.
def decide(method, site, origin, referer, app):
    if not is_state_changing(method):
        return True
    if site is not None:
        return site in ("same-origin", "none")
    if origin is not None:
        return origin == app
    return False  # not finished: the Referer is the last thing to try
