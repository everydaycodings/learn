# Say whether a Referer header (a full address, or None when missing) comes from the app's own origin. Compare the whole origin, not the start of the text.
import re

def referer_origin(referer, app):
    if referer is None:
        return False
    m = re.match(r"(https?://[^/?#]+)", referer.lower())
    return m is not None and m.group(1) == app
