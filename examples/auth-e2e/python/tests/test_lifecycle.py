# Runs the lifecycle listing against a real SQLite database: every (state, event) pair, session revocation, re-authentication and the attacks they stop.
import pytest

from app.lifecycle import FRESH, RULES, Refused, transition
from app.schema import add_account, add_session, add_token, add_user, open_db

STATES = ["unverified", "active", "locked", "deleted"]
CTX = dict(now=100, session="s-alice", auth_at=90, provider="google")


def setup(status):
    db = open_db()
    add_user(db, "u1", "alice@example.com", 0)
    add_account(db, "a1", "u1", "password", "u1", "$argon2id$demo")
    add_account(db, "a2", "u1", "google", "sub-9")
    add_session(db, "u1", "s-attacker", 0)
    add_session(db, "u1", "s-alice", 0)
    db.execute("UPDATE users SET status = ? WHERE id = 'u1'", (status,))
    return db


def count(db, sql):
    return db.execute(sql).fetchone()[0]


def test_every_state_event_pair_is_allowed_exactly_when_the_table_says():
    for state in STATES:
        for event, (start, end, *_rest) in RULES.items():
            db = setup(state)
            if state in start:
                r = transition(db, "u1", event, **CTX)
                assert r["from"] == state and r["to"] == (end or state)
            else:
                with pytest.raises(Refused):
                    transition(db, "u1", event, **CTX)
                assert count(db, "SELECT status FROM users") == state
                assert count(db, "SELECT count(*) FROM audit_events") == 0


def test_unknown_events_and_users_are_refused():
    db = setup("active")
    with pytest.raises(Refused):
        transition(db, "u1", "make_admin", **CTX)
    with pytest.raises(Refused):
        transition(db, "nobody", "lock", **CTX)


def test_stolen_session_is_cut_off_on_password_change_and_alices_stays():
    db = setup("active")
    assert transition(db, "u1", "change_password", **CTX)["revoked"] == 1
    assert [r[0] for r in db.execute("SELECT id_hash FROM sessions")] == ["s-alice"]


def test_with_no_current_session_others_revokes_everything():
    assert transition(setup("active"), "u1", "change_password", now=100, auth_at=90)["revoked"] == 2


@pytest.mark.parametrize("event", ["reset_password", "lock"])
def test_reset_and_lock_revoke_all_sessions(event):
    db = setup("active")
    assert transition(db, "u1", event, **CTX)["revoked"] == 2
    assert count(db, "SELECT count(*) FROM sessions") == 0


def test_change_email_tells_the_old_address():
    assert transition(setup("active"), "u1", "change_email", **CTX)["notify"] == "old email"


def test_sensitive_events_need_a_fresh_login():
    for auth_at in [None, 100 - FRESH, -1000]:
        db = setup("active")
        with pytest.raises(Refused, match="sign in again"):
            transition(db, "u1", "add_factor", now=100, session="s-alice", auth_at=auth_at)
        assert count(db, "SELECT count(*) FROM audit_events") == 0
    transition(setup("active"), "u1", "add_factor", now=100 + FRESH - 1, session="s-alice", auth_at=100)
    transition(setup("active"), "u1", "reset_password", now=100)


def test_the_last_way_to_sign_in_cannot_be_unlinked():
    db = setup("active")
    transition(db, "u1", "unlink_provider", **CTX)
    with pytest.raises(Refused, match="last way"):
        transition(db, "u1", "unlink_provider", **{**CTX, "provider": "password"})
    assert count(db, "SELECT count(*) FROM accounts") == 1


def test_deleting_scrubs_credentials_frees_the_email_and_keeps_the_audit_trail():
    db = setup("active")
    add_token(db, "u1", "t1", "reset_password", 0)
    db.execute("INSERT INTO two_factor (user_id, secret_enc) VALUES ('u1', x'00')")
    db.execute("INSERT INTO recovery_codes (code_hash, user_id) VALUES ('c1', 'u1')")
    assert transition(db, "u1", "delete_account", **CTX)["to"] == "deleted"
    for t in ["accounts", "sessions", "verification_tokens", "two_factor", "recovery_codes"]:
        assert count(db, f"SELECT count(*) FROM {t}") == 0, t
    assert count(db, "SELECT email FROM users") == "deleted-u1"
    assert count(db, "SELECT count(*) FROM audit_events WHERE user_id = 'u1'") == 1
    with pytest.raises(Refused):
        transition(db, "u1", "lock", **CTX)
    add_user(db, "u2", "alice@example.com", 200)


def test_a_failure_in_the_middle_rolls_everything_back():
    db = setup("active")
    db.execute("DROP TABLE audit_events")
    with pytest.raises(Exception):
        transition(db, "u1", "lock", **CTX)
    assert count(db, "SELECT status FROM users") == "active"
    assert count(db, "SELECT count(*) FROM sessions") == 2
