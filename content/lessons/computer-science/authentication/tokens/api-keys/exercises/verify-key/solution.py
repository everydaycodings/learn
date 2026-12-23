# Check a key against the table of rows (id to {hash, scopes, revoked}). Answer "ok" or the first reason in this order: the key's own checks, "unknown" (no row with that id),
# "wrong" (the hash of the secret does not match), "revoked", "scope" (the row does not list the scope the request needs).
# Given to you: checkKey(key) (as in the last exercise), sha256Hex(text) and sameText(a, b), which compares two texts without stopping at the first difference.
def verify_key(rows, key, need):
    why = check_key(key)
    if why != "ok":
        return why
    parts = key.split("_")
    row = rows.get(parts[2])
    if row is None:
        return "unknown"
    if not same_text(row["hash"], sha256_hex(parts[3])):
        return "wrong"
    if row["revoked"]:
        return "revoked"
    if need not in row["scopes"]:
        return "scope"
    return "ok"
