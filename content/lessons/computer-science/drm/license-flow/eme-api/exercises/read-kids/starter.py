# Read the key IDs from "keyids" initialization data (or a request): JSON with a "kids" list of base64url text. Return them in hex, or [] if anything is wrong.
def read_kids(text):
    data = json.loads(text)
    return []  # not finished: decode each entry of data["kids"], and what makes the whole thing bad?
