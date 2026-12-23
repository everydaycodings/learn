# After sign-in the page may ask to go to ?next=<address>. Return the address only if it is a path on this site, otherwise "/".
# A path starts with one slash and the next character is not a slash or a backslash. Refuse any control character (code below 32), such as a tab or a line break.
def safe_next(nxt):
    if nxt[:1] != "/" or nxt[1:2] in ("/", "\\"):
        return "/"
    if any(ord(c) < 32 for c in nxt):
        return "/"
    return nxt
