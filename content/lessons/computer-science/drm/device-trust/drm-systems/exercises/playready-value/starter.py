# Return what goes in the VALUE of a KID in a PlayReady Header: the key ID in PlayReady's GUID order (the first three groups reversed), turned into bytes and written in base64.
# guidSwap is given and returns the swapped key ID as 32 hex digits.
import base64
def playready_value(kid):
    swapped = kid  # not finished: which order does PlayReady want? guid_swap is given
    return base64.b64encode(bytes.fromhex(swapped)).decode()  # hex digits to real bytes, then base64
