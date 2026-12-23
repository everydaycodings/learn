# Runs the schema listing for real (sqlite3) and tries to break every constraint the lesson claims.
import sqlite3

import pytest

from app.schema import SCHEMA, add_account, add_session, add_token, add_user, consume_token, new_token, normalise_email, open_db, prove, sha256


def test_every_claimed_constraint_holds():
    proofs = prove()
    assert len(proofs) == 10
    for claim, held in proofs:
        assert held is True, claim


def test_without_pragma_the_cascade_does_nothing():
    db = sqlite3.connect(":memory:", isolation_level=None)
    for sql in SCHEMA:
        db.execute(sql)
    db.execute("INSERT INTO users (id, email, created_at) VALUES ('u', 'u@example.com', 0)")
    db.execute("INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u', 0, 9, 0)")
    db.execute("DELETE FROM users WHERE id = 'u'")
    assert db.execute("SELECT count(*) FROM sessions").fetchone()[0] == 1


def test_tokens_are_stored_hashed_and_spent_once():
    db = open_db()
    add_user(db, "u1", "alice@example.com", 0)
    raw, hashed = new_token()
    assert raw != hashed and hashed == sha256(raw) and len(raw) == 43
    add_token(db, "u1", hashed, "reset_password", 0)
    assert raw not in str(db.execute("SELECT * FROM verification_tokens").fetchall())
    assert consume_token(db, raw, "verify_email", 10) is None
    assert consume_token(db, "wrong", "reset_password", 10) is None
    assert consume_token(db, raw, "reset_password", 3600) is None
    assert consume_token(db, raw, "reset_password", 10) == "u1"
    assert consume_token(db, raw, "reset_password", 11) is None


def test_session_row_holds_a_hash_not_the_cookie():
    db = open_db()
    add_user(db, "u1", "alice@example.com", 0)
    raw, hashed = new_token()
    add_session(db, "u1", hashed, 0)
    assert db.execute("SELECT 1 FROM sessions WHERE id_hash = ?", (raw,)).fetchone() is None
    assert db.execute("SELECT 1 FROM sessions WHERE id_hash = ?", (sha256(raw),)).fetchone() is not None


def test_normalised_email_is_the_key():
    assert normalise_email("  Alice@Example.COM ") == "alice@example.com"
    assert normalise_email("ＡＬＩＣＥ@example.com") == "alice@example.com"
    assert normalise_email("alice+news@example.com") == "alice+news@example.com"
    db = open_db()
    add_user(db, "u1", "Alice@Example.com", 0)
    with pytest.raises(sqlite3.IntegrityError):
        add_user(db, "u2", " ALICE@example.com", 0)
    add_account(db, "a1", "u1", "google", "sub-1")
    with pytest.raises(sqlite3.IntegrityError):
        add_account(db, "a2", "u1", "google", "sub-1")
