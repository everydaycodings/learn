# Judge a nonce count. last is the highest count accepted so far for this nonce. nc must be exactly 8 lower-case hex digits and above zero. Return "bad" if it is not, "replay" if it is not above last, else "ok".
import re

def check_nc(last, nc):
    if not re.fullmatch(r"[0-9a-f]{8}", nc) or int(nc, 16) == 0:
        return "bad"
    return "ok" if int(nc, 16) > last else "replay"
