# The account lifecycle as a state machine on top of the schema: which events are allowed in which state, and what each one must also do.
# Time is a number of seconds passed in. Standard library only; the tables are the ones from schema.py.

FRESH = 300  # @note Sensitive actions need a login from the last five minutes. This is example.com's own rule.

# @step rules
# (states it may start from, state it ends in or None for "same", which sessions to revoke, who to tell, needs a fresh login)
RULES = {
    "verify_email":    (["unverified"], "active", "none", None, False),
    "lock":            (["active"], "locked", "all", "email", False),
    "unlock":          (["locked"], "active", "none", "email", False),
    "change_password": (["active"], None, "others", "email", True),
    "reset_password":  (["active"], None, "all", "email", False),
    "change_email":    (["active"], None, "others", "old email", True),
    "add_factor":      (["active"], None, "none", "email", True),
    "remove_factor":   (["active"], None, "others", "email", True),
    "link_provider":   (["active"], None, "none", "email", True),
    "unlink_provider": (["active"], None, "none", "email", True),
    "delete_account":  (["unverified", "active", "locked"], "deleted", "all", "email", True),
}  # @note The whole design in one table. None means the state stays the same. Anything not listed here, or not allowed from the current state, is refused.
# @end


class Refused(Exception):
    pass


# @step transition
def transition(db, user_id, event, now, session=None, auth_at=None, provider=None):
    if event not in RULES:
        raise Refused(f"unknown event {event}")  # @note An event name from outside is checked against the table, never trusted.
    start, end, revoke, notify, reauth = RULES[event]
    row = db.execute("SELECT status FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise Refused("no such user")
    status = row[0]
    if status not in start:
        raise Refused(f"{event} is not allowed when the account is {status}")  # @note The state machine itself: one lookup, and every other pair is refused.
    if reauth and not (auth_at is not None and now - auth_at < FRESH):
        raise Refused("sign in again first")  # @note A stolen session must not be enough to change the password or add the attacker's own authenticator.
    if event == "unlink_provider":
        n = db.execute("SELECT count(*) FROM accounts WHERE user_id = ? AND NOT (provider = ?)", (user_id, provider or "")).fetchone()[0]
        if n < 1:
            raise Refused("that is the last way to sign in")  # @note Unlinking the only login would lock the person out for good.
    db.execute("BEGIN")  # @note Everything below happens or nothing does. A crash between "state changed" and "sessions revoked" would leave the attacker logged in.
    try:
        to = end or status
        db.execute("UPDATE users SET status = ? WHERE id = ?", (to, user_id))
        if event == "verify_email":
            db.execute("UPDATE users SET email_verified_at = ? WHERE id = ?", (now, user_id))
        revoked = 0
        if revoke == "all":
            revoked = db.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,)).rowcount
        if revoke == "others":
            revoked = db.execute("DELETE FROM sessions WHERE user_id = ? AND id_hash != ?", (user_id, session or "")).rowcount  # @note Keep the session that made the change, drop the rest. With no current session given, drop all: a missing value must never mean "keep everything".
        if event == "unlink_provider":
            db.execute("DELETE FROM accounts WHERE user_id = ? AND provider = ?", (user_id, provider or ""))
        if event == "delete_account":
            for t in ["accounts", "verification_tokens", "two_factor", "recovery_codes"]:
                db.execute(f"DELETE FROM {t} WHERE user_id = ?", (user_id,))
            db.execute("UPDATE users SET email = ? WHERE id = ?", (f"deleted-{user_id}", user_id))  # @note The person's email is gone, and the address can sign up again. The row stays so audit events and other tables still point somewhere.
        db.execute("INSERT INTO audit_events (user_id, event, at) VALUES (?, ?, ?)", (user_id, event, now))
        db.execute("COMMIT")
        return {"from": status, "to": to, "revoked": revoked, "notify": notify}
    except Exception:
        db.execute("ROLLBACK")
        raise
# @end
