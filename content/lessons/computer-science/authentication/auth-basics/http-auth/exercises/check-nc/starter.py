# Judge a nonce count. last is the highest count accepted so far for this nonce. nc must be exactly 8 lower-case hex digits and above zero. Return "bad" if it is not, "replay" if it is not above last, else "ok".
import re

def check_nc(last, nc):
    return "ok"  # not finished: refuse a malformed count first, then compare its value with last
