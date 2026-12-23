# Decide what the refresh endpoint does with a token. rec is None (never issued) or a dict with "used" and "expires".
# Answer "unknown token", "family revoked", "expired", "issue new" (first use), or for a token used before:
# "revoke family" when detect is true, otherwise "refused: used before".
def rotate_decision(rec, family_revoked, now, detect):
    if rec is None:
        return "unknown token"
    if family_revoked:
        return "family revoked"
    if now >= rec["expires"]:
        return "expired"
    if rec["used"]:
        return "revoke family" if detect else "refused: used before"
    return "issue new"
