# Given to you: is_state_changing(method) is true for every method except GET, HEAD, OPTIONS and TRACE.
# referer_origin(referer, app) is true when a Referer address comes from exactly the app's origin.
import re

def is_state_changing(method):
    return method not in ("GET", "HEAD", "OPTIONS", "TRACE")

def referer_origin(referer, app):
    m = None if referer is None else re.match(r"(https?://[^/?#]+)", referer.lower())
    return m is not None and m.group(1) == app
