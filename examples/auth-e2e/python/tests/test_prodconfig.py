import dataclasses
import re
import secrets
import shutil
import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.testclient import TestClient

from authbuild_rig import BASE, ME, PW, code_for, make_rig, rig  # noqa: F401
from app.authclient import browser
from app.authroutes import create_app
from app.prodconfig import after_restore, hsts, pending_tables, problems, production_config, reencrypt, secret_list

SECRET_A, SECRET_B = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
GOOD = {"AUTH_SECRETS": f"1:{SECRET_A}", "APP_ENV": "production", "BASE_URL": "https://example.com", "MAIL_SENDER": "smtp", "COOKIE_SECURE": "true", "TRUSTED_ORIGINS": "https://example.com"}


def test_a_good_production_environment_has_no_problems():
    assert problems(GOOD) == []
    assert problems({**GOOD, "IDP_DISCOVERY_URL": "https://idp.example.test/.well-known/openid-configuration", "IDP_CLIENT_ID": "learn", "IDP_CLIENT_SECRET": "x"}) == []
    assert problems({**GOOD, "AUTH_SECRETS": f"2:{SECRET_B},1:{SECRET_A}"}) == []


@pytest.mark.parametrize("change, pattern", [
    ({"AUTH_SECRETS": None}, r"^secret: .* missing"),
    ({"AUTH_SECRETS": "1:tooshort"}, r"^secret: version 1 is shorter than 32"),
    ({"AUTH_SECRETS": "1:" + "ab" * 20}, r"fewer than 10 different characters"),
    ({"AUTH_SECRETS": f"2:{SECRET_B},1:tooshort"}, r"version 1 is shorter"),
    ({"AUTH_SECRETS": f"1:{SECRET_A},1:{SECRET_B}"}, r"share a version"),
    ({"APP_ENV": "development"}, r'^mode: APP_ENV is "development"'),
    ({"APP_ENV": None}, r'^mode: APP_ENV is ""'),
    ({"APP_ENV": "staging"}, r'^mode: APP_ENV is "staging"'),
    ({"BASE_URL": "http://example.com"}, r"^url: .* https"),
    ({"BASE_URL": "https://localhost:3000"}, r"^url: .* this machine"),
    ({"BASE_URL": None}, r"^url: .* missing"),
    ({"TRUSTED_ORIGINS": "https://example.com,*"}, r'^origins: "\*" has a wildcard'),
    ({"TRUSTED_ORIGINS": "https://*.example.com"}, r"has a wildcard"),
    ({"TRUSTED_ORIGINS": "http://example.org"}, r"^origins: .* not an https"),
    ({"COOKIE_SECURE": "false"}, r"^cookies: "),
    ({"MAIL_SENDER": None}, r"^mail: "),
    ({"MAIL_SENDER": "console"}, r"^mail: "),
    ({"IDP_DISCOVERY_URL": "http://idp.example.test/x", "IDP_CLIENT_ID": "a", "IDP_CLIENT_SECRET": "b"}, r"^idp: .* not an https"),
    ({"IDP_DISCOVERY_URL": "https://idp.example.test/x", "IDP_CLIENT_ID": "a"}, r"^idp: .* not set"),
])
def test_each_unsafe_setting_is_refused_one_problem_each_with_its_own_name(change, pattern):
    env = {k: v for k, v in {**GOOD, **change}.items() if v is not None}
    found = problems(env)
    assert len(found) == 1, found
    assert re.search(pattern, found[0])


def test_a_bad_environment_stops_the_boot_with_every_problem_listed_and_no_secret_printed():
    bad = {**GOOD, "AUTH_SECRETS": "1:hunter2hunter2", "APP_ENV": "development", "BASE_URL": "http://example.com"}
    with pytest.raises(SystemExit) as e:
        production_config(bad)
    text = str(e.value)
    assert text.startswith("refusing to start:") and len(text.split("\n")) == 4 and "hunter2hunter2" not in text
    assert production_config(GOOD)["secret"] == SECRET_A


def test_secret_list_reads_the_versions_newest_first():
    assert secret_list({"AUTH_SECRETS": "2:bbb,1:aaa"}) == [(2, "bbb"), (1, "aaa")]
    assert secret_list({}) == []


def test_every_response_carries_a_one_year_hsts_header_that_covers_subdomains():
    app = FastAPI()
    app.get("/")(lambda: "hi")
    app.get("/go")(lambda: RedirectResponse("/"))
    hsts(app)
    c = TestClient(app, base_url=BASE, follow_redirects=False)
    for path in ("/", "/go", "/missing"):
        assert c.get(path).headers["strict-transport-security"] == "max-age=31536000; includeSubDomains", path
    assert c.get("/go").status_code == 307


def test_rotation_re_encrypts_the_two_factor_secret_before_the_new_secret_is_deployed_and_sessions_survive(rig):
    b = rig.alice()
    rig.sign_in(b)
    enrol = b.post("/auth/two-factor/enable", json={"password": PW}).json()
    assert b.post("/auth/two-factor/confirm", json={"code": code_for(enrol["totpURI"])}).status_code == 200
    db = rig.db()
    old = db.execute("SELECT secret_enc FROM two_factor").fetchone()[0]
    db.close()

    def deploy(secret):  # a new process with the new secret, on the same database
        return TestClient(create_app(dataclasses.replace(rig.settings, secret=secret)), base_url=BASE, follow_redirects=False,
                          headers={"origin": BASE, "x-forwarded-for": "10.0.0.9"}, raise_server_exceptions=False)

    def code_works(client, ahead):
        client.post("/auth/sign-in", json={"email": ME, "password": PW})
        return client.post("/auth/two-factor/verify", json={"code": code_for(enrol["totpURI"], ahead)}).status_code

    assert code_works(deploy(SECRET_B), 1) == 500, "the new secret alone cannot read the old ciphertext"
    assert reencrypt(rig.settings.db_path, [SECRET_B, rig.settings.secret]) == 1
    db = rig.db()
    assert db.execute("SELECT secret_enc FROM two_factor").fetchone()[0] != old
    db.close()
    rig.run("DELETE FROM used_totp")
    after = deploy(SECRET_B)
    after.cookies.set("__Host-session", b.cookies.get("__Host-session"), domain="example.com")
    assert after.get("/me").status_code == 200, "sessions are random ids in a table: rotating the secret does not sign anyone out"
    assert code_works(after, 1) == 200


def test_migrations_a_deploy_lists_the_tables_it_still_has_to_create_and_start_up_finds_none(tmp_path):
    db = sqlite3.connect(tmp_path / "empty.db")
    assert sorted(pending_tables(db)) == sorted(["users", "accounts", "sessions", "verification_tokens", "two_factor", "audit_events", "used_totp", "rate_limits", "oidc_logins"])
    db.close()
    from app.authconfig import Settings, init_db
    init_db(Settings(base_url=BASE, secret="s" * 40, db_path=str(tmp_path / "empty.db"), send_mail=lambda m: None))
    assert pending_tables(sqlite3.connect(tmp_path / "empty.db")) == []


def test_backups_restoring_a_backup_brings_back_a_signed_out_session_and_a_spent_reset_link_until_after_restore_ends_them(rig, tmp_path):
    b = rig.alice()
    rig.sign_in(b)
    old_session = b.cookies.get("__Host-session")
    b.post("/auth/password/forgot", json={"email": ME})
    token = rig.outbox[-1]["token"]
    live = rig.db()
    backup = tmp_path / "backup.db"
    live.backup(sqlite3.connect(backup))  # the nightly backup
    live.close()
    shutil.copy(backup, tmp_path / "copy.db")

    # later: Alice resets her password because somebody else knew it
    assert b.post("/auth/password/reset", json={"token": token, "new_password": "a new passphrase for alice"}).status_code == 200
    assert b.get("/me").status_code == 401
    assert browser(rig.app, BASE, "10.0.0.8").post("/auth/password/reset", json={"token": token, "new_password": "x" * 12}).status_code == 400  # spent

    def restored(path):
        c = browser(create_app(dataclasses.replace(rig.settings, db_path=str(path))), BASE, "10.0.0.9")
        c.cookies.set("__Host-session", old_session, domain="example.com")
        return c

    bad = restored(backup)
    assert bad.get("/me").status_code == 200, "the old session is alive again"
    assert bad.post("/auth/password/reset", json={"token": token, "new_password": "mallory has the password"}).status_code == 200, "and so is the spent link"

    db = sqlite3.connect(tmp_path / "copy.db")
    after_restore(db)
    careful = restored(tmp_path / "copy.db")
    assert careful.get("/me").status_code == 401, "the old session is gone"
    assert careful.post("/auth/password/reset", json={"token": token, "new_password": "mallory has the password"}).status_code == 400, "and so is the link"
    assert db.execute("SELECT count(*) FROM audit_events WHERE event = 'restore'").fetchone()[0] == 1
    assert db.execute("SELECT count(*) FROM users").fetchone()[0] == 1, "the people are still there"


def test_wiring_config_proxy_rule_throttle_audit_log_and_hsts_fit_together_in_one_production_app(tmp_path):
    from app.authconfig import Settings
    from app.prodaudit import audit_log
    from app.prodlimits import BehindProxy, Throttle, account_throttle
    cfg = production_config(GOOD)
    lines = []
    app = create_app(Settings(base_url=cfg["base_url"], secret=cfg["secret"], db_path=str(tmp_path / "a.db"), send_mail=lambda m: None))
    account_throttle(app, Throttle())
    audit_log(app, cfg["secret"], lines.append)
    hsts(app)
    client = TestClient(BehindProxy(app, ["10.0.0.0/8"]), base_url=BASE, follow_redirects=False, client=("10.0.0.5", 50000), headers={"origin": BASE})
    res = client.post("/auth/sign-in", json={"email": ME, "password": "wrong"}, headers={"x-forwarded-for": "1.2.3.4, 203.0.113.7"})
    assert res.status_code == 401
    assert res.headers["strict-transport-security"] == "max-age=31536000; includeSubDomains"
    import json
    assert len(lines) == 1 and json.loads(lines[0])["ip"] == "203.0.113.7" and json.loads(lines[0])["ok"] is False
    assert client.get("/me").status_code == 401, "the guard still answers"
