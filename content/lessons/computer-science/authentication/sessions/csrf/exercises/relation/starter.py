# How does the page at "frm" relate to the server at "to"? "same-origin", "same-site" (same scheme and registrable domain) or "cross-site".
def relation(frm, to):
    a, b = parts(frm), parts(to)
    if a == b:
        return "same-origin"
    return "cross-site"  # not finished: when is it the same site?
