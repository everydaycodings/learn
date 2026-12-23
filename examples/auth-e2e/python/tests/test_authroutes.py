import time

from authbuild_rig import BASE, IDP, ME, PW, code_for, make_rig, rig  # noqa: F401


def with_totp(rig):
    b = rig.alice()
    rig.sign_in(b)
    uri = b.post("/auth/two-factor/enable", json={"password": PW}).json()["totpURI"]
    assert b.post("/auth/two-factor/confirm", json={"code": code_for(uri)}).status_code == 200
    b.post("/auth/sign-out")
    return uri


def test_a_wrong_password_and_an_unknown_email_get_the_same_answer(rig):
    rig.alice()
    wrong = rig.sign_in(rig.browser(), "not the password")
    unknown = rig.browser().post("/auth/sign-in", json={"email": "nobody@example.com", "password": PW})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.text == unknown.text
    assert "set-cookie" not in wrong.headers


def test_an_existing_address_cannot_be_found_through_sign_up(rig):
    rig.alice()
    new = rig.browser().post("/auth/sign-up", json={"name": "X", "email": "carol@example.com", "password": "another password"})
    again = rig.browser().post("/auth/sign-up", json={"name": "Someone", "email": ME, "password": "another password"})
    assert (again.status_code, again.json()) == (new.status_code, new.json())
    assert rig.sign_in(rig.browser(), "another password").status_code == 401  # and it changed nothing


def test_an_unverified_email_cannot_sign_in_even_with_the_right_password(rig):
    b = rig.browser()
    b.post("/auth/sign-up", json={"name": "Alice", "email": ME, "password": PW})
    res = rig.sign_in(b)
    assert res.status_code == 403 and "set-cookie" not in res.headers
    assert b.get("/me").status_code == 401
    assert rig.db().execute("SELECT count(*) FROM sessions").fetchone()[0] == 0


def test_a_wrong_verification_token_does_not_verify(rig):
    b = rig.browser()
    b.post("/auth/sign-up", json={"name": "Alice", "email": ME, "password": PW})
    assert b.post("/auth/verify-email", json={"token": rig.outbox[0]["token"][:-3] + "AAA"}).status_code == 400
    assert rig.sign_in(b).status_code == 403
    assert b.post("/auth/verify-email", json={"token": rig.outbox[0]["token"]}).status_code == 200
    assert b.post("/auth/verify-email", json={"token": rig.outbox[0]["token"]}).status_code == 400  # spent


def test_a_reset_token_works_once_and_old_sessions_die(rig):
    b = rig.alice()
    rig.sign_in(b)
    unknown = b.post("/auth/password/forgot", json={"email": "nobody@example.com"})
    known = b.post("/auth/password/forgot", json={"email": ME})
    assert unknown.text == known.text
    resets = [m for m in rig.outbox if m["kind"] == "reset"]
    assert len(resets) == 1
    token = resets[0]["token"]
    assert b.post("/auth/password/reset", json={"token": token, "new_password": "brand new passphrase"}).status_code == 200
    assert b.post("/auth/password/reset", json={"token": token, "new_password": "second try passphrase"}).status_code == 400
    assert b.get("/me").status_code == 401
    assert rig.sign_in(rig.browser(), PW).status_code == 401
    assert rig.sign_in(rig.browser(), "brand new passphrase").status_code == 200


def test_an_expired_reset_token_is_refused(rig):
    b = rig.alice()
    b.post("/auth/password/forgot", json={"email": ME})
    rig.run("UPDATE verification_tokens SET expires_at = 1")
    assert b.post("/auth/password/reset", json={"token": rig.outbox[-1]["token"], "new_password": "brand new passphrase"}).status_code == 400


def test_a_too_short_new_password_does_not_spend_the_token(rig):
    b = rig.alice()
    b.post("/auth/password/forgot", json={"email": ME})
    token = rig.outbox[-1]["token"]
    assert b.post("/auth/password/reset", json={"token": token, "new_password": "short"}).status_code == 422
    assert b.post("/auth/password/reset", json={"token": token, "new_password": "long enough passphrase"}).status_code == 200


def test_a_session_is_dead_after_sign_out_even_for_someone_holding_the_cookie(rig):
    b = rig.alice()
    rig.sign_in(b)
    stolen = b.cookies.get("__Host-session")
    assert b.get("/me").status_code == 200
    assert b.post("/auth/sign-out").status_code == 200
    assert rig.db().execute("SELECT count(*) FROM sessions").fetchone()[0] == 0
    thief = rig.browser()
    thief.cookies.set("__Host-session", stolen, domain="example.com", path="/")
    assert thief.get("/me").status_code == 401


def test_a_forged_or_expired_cookie_is_not_a_session(rig):
    b = rig.alice()
    rig.sign_in(b)
    real = b.cookies.get("__Host-session")
    other = rig.browser()

    def status(value, name="__Host-session"):
        other.cookies.clear()
        other.cookies.set(name, value, domain="example.com", path="/")
        return other.get("/me").status_code

    assert status(real) == 200
    assert status("x" * len(real)) == 401  # a made-up id
    assert status(real[:-1] + ("A" if real[-1] != "A" else "B")) == 401  # one character changed
    assert status(real, "session") == 401  # the right value under the wrong name
    assert rig.db().execute("SELECT id_hash FROM sessions").fetchone()[0] != real  # the table holds only a hash
    rig.run("UPDATE sessions SET expires_at = ?", int(time.time()) - 1)
    assert status(real) == 401  # expired


def test_the_session_cookie_has_exactly_the_flags_we_chose(rig):
    b = rig.alice()
    set_cookie = rig.sign_in(b).headers["set-cookie"]
    assert set_cookie.startswith("__Host-session=")
    parts = [p.strip() for p in set_cookie.split(";")]
    assert sorted(parts[1:]) == sorted(["Max-Age=604800", "Path=/", "HttpOnly", "Secure", "SameSite=lax"])
    assert "domain" not in set_cookie.lower()


def test_sessions_slide_forward_once_a_day(rig):
    b = rig.alice()
    rig.sign_in(b)
    rig.run("UPDATE sessions SET expires_at = ?", int(time.time()) + 5 * 86400)
    assert b.get("/me").status_code == 200
    left = rig.db().execute("SELECT expires_at FROM sessions").fetchone()[0] - time.time()
    assert abs(left - 7 * 86400) < 60


def test_protected_routes_need_a_session_and_refuse_other_sites(rig):
    assert rig.browser().get("/notes").status_code == 401
    assert rig.browser().post("/notes", json={"text": "x"}).status_code == 401
    b = rig.alice()
    rig.sign_in(b)
    assert b.post("/notes", json={"text": "mine"}).status_code == 201
    assert b.post("/notes", json={"text": "x"}, headers={"origin": "https://evil.example"}).status_code == 403
    assert b.post("/notes", json={"text": "x"}, headers={"sec-fetch-site": "cross-site"}).status_code == 403
    assert b.post("/auth/sign-out", headers={"origin": "https://evil.example"}).status_code == 403
    assert b.get("/me").status_code == 200  # still signed in after all of that
    assert b.get("/notes").json() == {"notes": ["mine"]}


def test_a_wrong_totp_code_and_a_spent_one_are_refused(rig):
    uri = with_totp(rig)
    b = rig.browser()
    assert rig.sign_in(b).json() == {"two_factor": True}
    assert b.get("/me").status_code == 401  # a password alone is not a session
    assert b.post("/auth/two-factor/verify", json={"code": code_for(uri)}).status_code == 401  # spent at enrolment
    assert b.post("/auth/two-factor/verify", json={"code": "000000"}).status_code == 401
    nxt = code_for(uri, 1)
    assert b.post("/auth/two-factor/verify", json={"code": nxt}).status_code == 200
    eve = rig.browser()
    rig.sign_in(eve)
    assert eve.post("/auth/two-factor/verify", json={"code": nxt}).status_code == 401  # replayed


def test_five_wrong_codes_end_the_challenge(make_rig):
    rig = make_rig(limit_attempts=False)
    uri = with_totp(rig)
    b = rig.browser()
    rig.sign_in(b)
    codes = [b.post("/auth/two-factor/verify", json={"code": str(100000 + i)}).status_code for i in range(5)]
    assert codes == [401] * 5
    assert b.post("/auth/two-factor/verify", json={"code": code_for(uri, 1)}).status_code == 401  # even the right one


def test_two_factor_cannot_be_replaced_without_the_password_or_silently(rig):
    uri = with_totp(rig)
    b = rig.browser()
    rig.sign_in(b)
    b.post("/auth/two-factor/verify", json={"code": code_for(uri, 1)})
    assert b.post("/auth/two-factor/enable", json={"password": "wrong"}).status_code == 401
    assert b.post("/auth/two-factor/enable", json={"password": PW}).status_code == 409


def test_the_two_factor_secret_is_encrypted_at_rest(rig):
    uri = with_totp(rig)
    secret = uri.split("secret=")[1].split("&")[0]
    stored = rig.db().execute("SELECT secret_enc FROM two_factor").fetchone()[0]
    assert secret.encode() not in stored


def test_limits_sign_in_is_limited_per_address(rig):
    b = rig.browser("203.0.113.9")
    codes = [rig.sign_in(b, f"guess {i}").status_code for i in range(12)]
    assert codes == [401] * 10 + [429] * 2
    assert rig.sign_in(rig.browser("203.0.113.10"), "guess").status_code == 401


def test_the_docs_pages_are_not_public(rig):
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert rig.browser().get(path).status_code == 404


def test_old_password_hashes_are_upgraded_at_sign_in(rig):
    from pwdlib import PasswordHash
    from pwdlib.hashers.argon2 import Argon2Hasher
    b = rig.alice()
    weak = PasswordHash((Argon2Hasher(time_cost=1, memory_cost=8192, parallelism=1),)).hash(PW)
    rig.run("UPDATE accounts SET password_hash = ?", weak)
    assert rig.sign_in(b).status_code == 200
    now_hash = rig.db().execute("SELECT password_hash FROM accounts").fetchone()[0]
    assert now_hash.startswith("$argon2id$v=19$m=65536,t=3,p=4$")


# ---- login with an identity provider -----------------------------------------

def oidc_login(rig, tamper=None, b=None):
    import httpx2
    b = b or rig.browser()
    start = b.get("/auth/oidc/start")
    assert start.status_code == 302
    url = start.headers["location"]
    hop = httpx2.Client(transport=httpx2.WSGITransport(app=rig.idp)).get(url)
    back = hop.headers["location"]
    if tamper:
        back = tamper(back)
    return b, b.get(back.replace(BASE, "")), url


def test_login_with_the_identity_provider_the_whole_round_trip(rig):
    b, res, url = oidc_login(rig)
    assert url.startswith(IDP + "/authorize?")
    for needle in ("state=", "nonce=", "code_challenge=", "code_challenge_method=S256", "scope=openid"):
        assert needle in url
    assert res.status_code == 302 and res.headers["location"] == "/"
    assert b.get("/me").json()["email"] == ME
    assert rig.db().execute("SELECT provider, subject FROM accounts").fetchall() == [("idp", "idp-user-1")]


def test_a_callback_with_the_wrong_state_signs_nobody_in(rig):
    b, res, _ = oidc_login(rig, lambda u: u.replace("state=", "state=x"))
    assert res.status_code == 401
    assert b.get("/me").status_code == 401
    assert rig.db().execute("SELECT count(*) FROM users").fetchone()[0] == 0


def test_a_callback_from_another_browser_is_refused(rig):
    # the attacker starts a login, and tricks Alice's browser into finishing it
    attacker = rig.browser()
    import httpx2
    url = attacker.get("/auth/oidc/start").headers["location"]
    back = httpx2.Client(transport=httpx2.WSGITransport(app=rig.idp)).get(url).headers["location"]
    victim = rig.browser()  # has no state cookie
    assert victim.get(back.replace(BASE, "")).status_code == 401
    assert victim.get("/me").status_code == 401


def test_a_state_works_only_once(rig):
    seen = []
    b, res, _ = oidc_login(rig, lambda u: seen.append(u) or u)
    assert res.status_code == 302
    b.post("/auth/sign-out")
    b.cookies.set("__Host-oidc", seen[0].split("state=")[1].split("&")[0], domain="example.com", path="/")
    assert b.get(seen[0].replace(BASE, "")).status_code == 401
    assert b.get("/me").status_code == 401


def test_an_id_token_with_the_wrong_nonce_is_refused(rig):
    rig.idp.nonce_override = "a nonce from some other login"
    b, res, _ = oidc_login(rig)
    assert res.status_code == 401 and b.get("/me").status_code == 401
    assert rig.db().execute("SELECT count(*) FROM users").fetchone()[0] == 0


def test_an_id_token_from_the_wrong_issuer_is_refused(rig):
    rig.idp.issuer = "https://evil.example"
    b, res, _ = oidc_login(rig)
    assert res.status_code == 401 and b.get("/me").status_code == 401


def test_an_id_token_for_another_client_signed_by_another_key_or_expired_is_refused(rig):
    from authbuild_rig import ECKey
    cheats = [("audience", lambda: setattr(rig.idp, "audience", "some-other-app")),
              ("signature", lambda: setattr(rig.idp, "signer", ECKey.generate_key("P-256", {"kid": "k1"}))),
              ("expiry", lambda: setattr(rig.idp, "lifetime", -120))]
    for name, cheat in cheats:
        cheat()
        b, res, _ = oidc_login(rig)
        assert res.status_code == 401 and b.get("/me").status_code == 401, name
        rig.idp.audience, rig.idp.signer, rig.idp.lifetime = "learn-client", rig.idp.key, 300
    assert rig.db().execute("SELECT count(*) FROM users").fetchone()[0] == 0


def test_an_unverified_provider_email_does_not_take_over_an_account(rig):
    rig.alice()
    rig.idp.email_verified = False
    b, res, _ = oidc_login(rig)
    assert res.status_code == 401 and b.get("/me").status_code == 401
    assert rig.db().execute("SELECT count(*) FROM accounts WHERE provider = 'idp'").fetchone()[0] == 0


def test_a_password_set_before_the_mailbox_was_proven_does_not_survive_the_provider(rig):
    mallory = rig.browser()
    mallory.post("/auth/sign-up", json={"name": "Mallory", "email": ME, "password": "mallory's password"})  # never verified
    b, res, _ = oidc_login(rig)  # the real Alice arrives through the provider, which has verified her address
    assert res.status_code == 302 and b.get("/me").json()["email"] == ME
    assert rig.sign_in(rig.browser(), "mallory's password").status_code == 401
