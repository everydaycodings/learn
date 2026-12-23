import re
from unittest import mock

from authbuild_rig import ME, PW, code_for, make_rig, rig  # noqa: F401
from app.authclient import alice_journey
from app.authconfig import SCHEMA, check_password, hash_password, hasher, new_token, sha256


def test_passwords_are_argon2id_in_the_standard_form_and_interoperate_with_node(rig):
    h = hash_password(PW)
    assert re.fullmatch(r"\$argon2id\$v=19\$m=65536,t=3,p=4\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}", h)
    assert check_password(PW, h)[0] and not check_password(PW + "x", h)[0]
    assert h != hash_password(PW), "a fresh salt each time"
    # made by node:crypto's argon2 in the TypeScript tests
    from_node = "$argon2id$v=19$m=65536,t=3,p=4$dR7ewZyC1hcKmNbPp3ULeg$3Wok8DHGAdFLw/TNH88qZpioRYQaiuLW7z2ACLxqP3U"
    assert check_password(PW, from_node) == (True, None)


def test_an_unknown_address_costs_one_hash_check_like_a_known_one(rig):
    rig.alice()
    with mock.patch.object(hasher, "verify_and_update", wraps=hasher.verify_and_update) as spy:
        rig.sign_in(rig.browser(), "wrong")
        rig.browser().post("/auth/sign-in", json={"email": "nobody@example.com", "password": "wrong"})
    assert spy.call_count == 2


def test_tokens_and_sessions_are_stored_only_as_hashes(rig):
    b = rig.alice()
    verify_token = rig.outbox[0]["token"]
    rig.sign_in(b)
    b.post("/auth/password/forgot", json={"email": ME})
    reset_token = rig.outbox[-1]["token"]
    cookie = b.cookies.get("__Host-session")
    db = rig.db()
    for table, column, raw in (("sessions", "id_hash", cookie), ("verification_tokens", "token_hash", verify_token), ("verification_tokens", "token_hash", reset_token)):
        stored = [r[0] for r in db.execute(f"SELECT {column} FROM {table}")]
        assert sha256(raw) in stored and raw not in stored
    raw, hashed = new_token()
    assert hashed == sha256(raw) and len(raw) >= 43  # 32 random bytes, written as 43 characters


def test_no_password_is_stored_and_the_hash_is_argon2id(rig):
    rig.alice()
    db = rig.db()
    assert db.execute("SELECT password_hash FROM accounts").fetchone()[0].startswith("$argon2id$v=19$m=65536,t=3,p=4$")
    assert not any("pass" in r[1] for r in db.execute("PRAGMA table_info(users)"))
    assert any("ON DELETE CASCADE" in sql for sql in SCHEMA)


def test_deleting_a_user_removes_their_sessions_and_keeps_the_audit_trail(rig):
    b = rig.alice()
    rig.sign_in(b)
    db = rig.db()
    db.execute("PRAGMA foreign_keys = ON")
    uid = db.execute("SELECT id FROM users").fetchone()[0]
    db.execute("DELETE FROM users WHERE id = ?", (uid,))
    db.commit()
    assert db.execute("SELECT count(*) FROM sessions").fetchone()[0] == 0
    assert db.execute("SELECT count(*) FROM audit_events").fetchone()[0] > 0
    assert db.execute("SELECT count(*) FROM audit_events WHERE user_id IS NOT NULL").fetchone()[0] == 0


def test_the_audit_trail_has_events_and_no_secrets(rig):
    alice_journey(rig.browser(), rig.outbox, code_for)
    rows = str(rig.db().execute("SELECT * FROM audit_events").fetchall())
    assert "sign_in_two_factor" in rows and "password_reset" in rows and "sign_in_unverified" in rows
    for secret in (PW, "a new passphrase for alice", *[m["token"] for m in rig.outbox]):
        assert secret not in rows


# The break-it lab. Each probe is one attack and answers "did it work?". Each setting is turned off in turn,
# and exactly the attack that setting stops must start to work.
def cross_site_sign_out(make_rig, **flags):
    rig = make_rig(**flags)
    b = rig.alice()
    rig.sign_in(b)
    return b.post("/auth/sign-out", headers={"origin": "https://evil.example"}).status_code == 200


def page_script_reads_cookie(make_rig, **flags):
    rig = make_rig(**flags)
    return "HttpOnly" not in rig.sign_in(rig.alice()).headers["set-cookie"]


def eleven_guesses(make_rig, **flags):
    rig = make_rig(**flags)
    rig.alice()
    b = rig.browser("198.51.100.7")
    for i in range(10):
        rig.sign_in(b, f"guess {i}")
    return rig.sign_in(b).status_code == 200


def unproven_address(make_rig, **flags):
    rig = make_rig(**flags)
    b = rig.browser()
    b.post("/auth/sign-up", json={"name": "Mallory", "email": ME, "password": "mallory's password"})
    return rig.sign_in(b, "mallory's password").status_code == 200


def watched_code(make_rig, **flags):
    rig = make_rig(**flags)
    b = rig.alice()
    rig.sign_in(b)
    uri = b.post("/auth/two-factor/enable", json={"password": PW}).json()["totpURI"]
    b.post("/auth/two-factor/confirm", json={"code": code_for(uri)})
    b.post("/auth/sign-out")
    first, second = rig.browser(), rig.browser()
    rig.sign_in(first)
    rig.sign_in(second)
    code = code_for(uri, 1)
    first.post("/auth/two-factor/verify", json={"code": code})
    return second.post("/auth/two-factor/verify", json={"code": code}).status_code == 200


PROBES = [cross_site_sign_out, page_script_reads_cookie, eleven_guesses, unproven_address, watched_code]
SWITCHES = ["check_origin", "cookie_httponly", "limit_attempts", "require_verified", "spend_totp_codes"]


def test_break_it_with_everything_on_no_attack_works_and_each_switch_lets_in_exactly_its_own(make_rig):
    assert [p(make_rig) for p in PROBES] == [False] * 5
    for i, flag in enumerate(SWITCHES):
        assert [p(make_rig, **{flag: False}) for p in PROBES] == [j == i for j in range(5)], flag
