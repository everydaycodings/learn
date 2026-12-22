# Given to you: well_formed(id) is true for exactly 32 lowercase hex characters.
# rows maps an id to [user, created, seen]. A user of "" means nobody has logged in to that session yet.
import re

def well_formed(id):
    return re.fullmatch(r"[0-9a-f]{32}", id) is not None
