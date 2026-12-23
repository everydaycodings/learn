# Say whether a Referer header (a full address, or None when missing) comes from the app's own origin. Compare the whole origin, not the start of the text.
def referer_origin(referer, app):
    if referer is None:
        return False
    return referer.startswith(app)  # not finished: cut the address down to its origin first
