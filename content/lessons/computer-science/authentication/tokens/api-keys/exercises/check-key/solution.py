# Say whether a key is acceptable to read: "empty", "shape" (wrong pieces, lengths or characters), "checksum" (right shape, checksum does not fit) or "ok".
# A key has five pieces joined by underscores: exa, live or test, 8 hex characters, 40 hex characters, 8 hex characters. Hex characters are 0-9 and a-f in lower case.
# Given to you: checksum(text), which returns the checksum of a text as 8 hex characters.
def check_key(key):
    if key == "":
        return "empty"
    parts = key.split("_")
    shaped = (len(parts) == 5 and parts[0] == "exa" and parts[1] in ("live", "test") and [len(p) for p in parts[2:]] == [8, 40, 8]
              and set("".join(parts[2:])) <= set("0123456789abcdef"))
    if not shaped:
        return "shape"
    return "ok" if checksum(key[:key.rindex("_")]) == parts[4] else "checksum"
