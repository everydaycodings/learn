# A receiver does these steps in order and stops at the first failure: "check tag", "decrypt", "check padding".
# Return the steps it ran, then the reply: "ok" when both checks pass, otherwise "invalid message".
def open_order(tag_ok, padding_ok):
    if not tag_ok:
        return ["check tag", "invalid message"]
    if not padding_ok:
        return ["check tag", "decrypt", "check padding", "invalid message"]
    return ["check tag", "decrypt", "check padding", "ok"]
