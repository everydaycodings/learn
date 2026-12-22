# Turn the reason a message failed into the one reply the network may see: "ok" stays "ok", anything else becomes "invalid message".
def public_reply(reason):
    return "ok" if reason == "ok" else "invalid message"
