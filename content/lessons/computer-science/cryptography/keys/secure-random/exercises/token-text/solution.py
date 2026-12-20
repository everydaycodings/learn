# Turn token bytes into text: the label rst_ followed by each byte as two lower-case hex characters.
def token_text(bytes_):
    return "rst_" + "".join(f"{b:02x}" for b in bytes_)
