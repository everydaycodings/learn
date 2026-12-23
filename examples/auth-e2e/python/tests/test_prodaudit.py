import json
from datetime import datetime, timedelta, timezone

from authbuild_rig import ME, PW, code_for, make_rig, rig  # noqa: F401
from app.authclient import alice_journey
from app.prodaudit import audit_log, distance_km, impossible_travel, line, redact, stuffing, who

SECRET = "a-test-secret-of-32-characters-xyz"


def test_who_gives_the_same_pseudonym_for_the_same_email_and_never_holds_the_email():
    assert who(SECRET, "alice@example.com") == "571191b322b4bc77"  # the same value the TypeScript test gets, made with openssl dgst -hmac
    assert who(SECRET, "  Alice@Example.com ") == "571191b322b4bc77"
    assert who(SECRET, "alice@example.org") != who(SECRET, "alice@example.com")
    assert who("another-secret-another-secret-123", "alice@example.com") != who(SECRET, "alice@example.com")


def test_line_has_five_fields_on_one_line_and_a_hostile_value_cannot_start_a_second_event():
    at = datetime(2026, 12, 22, 10, 0, tzinfo=timezone.utc)
    assert line("sign_in", False, "571191b322b4bc77", "203.0.113.7", at) == \
        '{"at":"2026-12-22T10:00:00.000Z","event":"sign_in","who":"571191b322b4bc77","ip":"203.0.113.7","ok":false}'
    hostile = line("sign_in", False, ip='1.1.1.1\n{"event":"admin_login","ok":true}', at=at)
    assert len(hostile.split("\n")) == 1 and json.loads(hostile)["event"] == "sign_in"


def test_redact_replaces_tokens_in_urls_bearer_values_cookie_values_and_private_keys():
    assert redact("GET /api/auth/verify-email?token=eyJhbGciOi.abc.def&callbackURL=/") == "GET /api/auth/verify-email?token=[redacted]&callbackURL=/"
    assert redact("GET /api/auth/reset-password/DbKJHOwvloH3lzi5HGr6IDq0?callbackURL=%2Freset") == "GET /api/auth/reset-password/[redacted]?callbackURL=%2Freset"
    assert redact("Authorization: Bearer abc.def-123") == "Authorization: Bearer [redacted]"
    assert redact("cookie: __Host-session=Yqs0hDZVFVh2oSxS.sig%3D; theme=dark") == "cookie: __Host-session=[redacted]; theme=dark"
    assert redact({"event": "x", "body": {"email": "a@b.c", "password": "hunter2", "list": ["?code=123456&x=1"]}, "resetUrl": "https://example.com/reset?token=abc"}) == \
        {"event": "x", "body": {"email": "a@b.c", "password": "[redacted]", "list": ["?code=[redacted]&x=1"]}, "resetUrl": "[redacted]"}
    assert redact("nothing private here") == "nothing private here"


def run_journey(rig, extra):
    sink = []
    extra(rig.app, sink)
    codes, urls = [], []

    def code(otpauth, ahead=0):
        urls.append(otpauth)
        codes.append(code_for(otpauth, ahead))
        return codes[-1]

    b = rig.browser("203.0.113.7")
    alice_journey(b, rig.outbox, code)
    secrets = [x for m in rig.outbox for x in (m["token"], m["url"])] + urls + [u.split("secret=")[1].split("&")[0] for u in urls] + codes \
        + [PW, "a new passphrase for alice"] + list(b.cookies.values())
    return sink, secrets


def test_real_app_alices_whole_journey_is_logged_without_one_password_token_code_link_or_cookie(rig):
    sink, secrets = run_journey(rig, lambda app, s: audit_log(app, SECRET, s.append))
    text = "\n".join(sink)
    for s in secrets:
        assert s not in text, f"a secret is in the log: {s[:6]}..."
    assert "alice@example.com" not in text
    rows = [json.loads(x) for x in sink]
    assert " ".join(r["event"] + ("" if r["ok"] else "!") for r in rows) == \
        "sign_up sign_in! verify_email sign_in two_factor_enable two_factor_verify sign_out sign_in two_factor_verify reset_requested password_reset sign_in"
    assert rows[1]["who"] == who(SECRET, ME), "the failed sign-in still names an account"
    assert all(r["ip"] == "203.0.113.7" and list(r) == ["at", "event", "who", "ip", "ok"] for r in rows)


def test_real_app_the_test_can_fail_a_logger_that_writes_the_request_body_puts_the_password_in_the_log(rig):
    def naive(app, sink):
        @app.middleware("http")
        async def log_body(request, call_next):
            sink.append(json.dumps({"path": request.url.path, "body": (await request.body()).decode()}))
            return await call_next(request)
    sink, secrets = run_journey(rig, naive)
    text = "\n".join(sink)
    assert PW in text and sum(s in text for s in secrets) >= 3


def test_alerts_ten_accounts_failing_from_one_address_is_stuffing_one_persons_typos_are_not_and_a_slow_botnet_shows_as_spread():
    def row(at, w, ip, ok=False):
        return {"at": at, "event": "sign_in", "who": w, "ip": ip, "ok": ok}
    stuffed = [row(1000 + i, f"u{i}", "203.0.113.7") for i in range(10)]
    assert stuffing(stuffed, 1100) == [{"kind": "stuffing", "ip": "203.0.113.7", "accounts": 10}]
    assert stuffing(stuffed[1:], 1100) == []  # nine accounts is under the limit
    assert stuffing(stuffed, 1700) == []  # ten minutes later the failures are old
    assert stuffing([row(1000 + i, "alice", "198.51.100.4") for i in range(30)], 1100) == []  # thirty typos on one account
    assert stuffing([{**r, "ok": True} for r in stuffed] + [row(1000, "u99", "1.1.1.1", True)], 1100) == []  # successes do not count
    botnet = [row(1000 + i, f"u{i}", f"198.51.100.{i}") for i in range(50)]
    assert stuffing(botnet, 1100) == [{"kind": "spread", "accounts": 50, "ips": 50}]


def test_impossible_travel_uses_the_haversine_distance_and_a_speed_no_aircraft_flies():
    london, sydney, paris = (51.5072, -0.1276, 0), (-33.8688, 151.2093, 7200), (48.8566, 2.3522, 7200)
    assert round(distance_km((0, 0, 0), (1, 0, 0))) == 111  # one degree of latitude on a 6371 km sphere
    assert round(distance_km(london, sydney)) == 16994
    assert round(distance_km(london, paris)) == 344
    assert impossible_travel(london, sydney)  # 17 000 km in two hours
    assert not impossible_travel(london, paris)  # 344 km in two hours
    assert not impossible_travel(london, (-33.8688, 151.2093, 24 * 3600))  # the next day it is a flight
    assert not impossible_travel(london, (51.6, 0, 30))  # a few km in half a minute is a lookup error
    assert not impossible_travel(london, (48.8566, 2.3522, 0))  # 344 km at once is under the 500 km floor


def test_real_app_ten_failed_sign_ins_on_ten_accounts_from_one_address_raise_the_alert_three_typos_do_not(rig):
    sink, t = [], [datetime(2026, 12, 22, 10, 0, tzinfo=timezone.utc)]

    def clock():
        t[0] += timedelta(seconds=1)
        return t[0]
    audit_log(rig.app, SECRET, sink.append, clock)
    attacker, alice = rig.browser("203.0.113.7"), rig.browser("198.51.100.4")
    for i in range(10):
        attacker.post("/auth/sign-in", json={"email": f"victim{i}@example.com", "password": "Summer2026!"})
    for _ in range(3):
        alice.post("/auth/sign-in", json={"email": ME, "password": "typo"})
    rows = [{**json.loads(x), "at": datetime.fromisoformat(json.loads(x)["at"].replace("Z", "+00:00")).timestamp()} for x in sink]
    assert len(rows) == 13
    assert stuffing(rows, t[0].timestamp()) == [{"kind": "stuffing", "ip": "203.0.113.7", "accounts": 10}]


def test_break_it_a_reset_link_in_the_log_is_a_password_for_alices_account_and_the_redacted_line_is_not(rig):
    import re
    rig.alice()
    rig.browser("198.51.100.4").post("/auth/password/forgot", json={"email": ME})
    mail = rig.outbox[-1]
    logged = f"[mail to {mail['to']}] {mail['kind']}: {mail['url']}"  # what examples/auth-e2e/python/serve.py prints

    def take_over(log_line):
        token = (re.search(r"token=([^&\s]+)", log_line) or re.search(r"(no-token-in-the-log)", "no-token-in-the-log")).group(1)
        return rig.browser("203.0.113.7").post("/auth/password/reset", json={"token": token, "new_password": "mallory has the password"}).status_code

    assert redact(logged) == f"[mail to {ME}] reset: https://example.com/reset-password?token=[redacted]"
    assert take_over(redact(logged)) == 400  # the redacted line has no token to use
    assert take_over(logged) == 200  # the raw line is the key to the account
    assert rig.sign_in(rig.browser("203.0.113.8"), "mallory has the password").status_code == 200
