# Given to you: IDLE and ABSOLUTE are the two limits in seconds. demo_id(n) is the n-th id (a counter that looks random, so results repeat).
# well_formed(id) is true for exactly 32 lowercase hex characters.
import re

IDLE = 1800
ABSOLUTE = 28800

def demo_id(n):
    return "".join("%02x" % ((n * 37 + j * 11 + 5) % 256) for j in range(16))

def well_formed(id):
    return re.fullmatch(r"[0-9a-f]{32}", id) is not None
