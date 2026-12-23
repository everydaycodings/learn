# A test driver, not a UI: a browser stand-in that keeps cookies, and Alice's whole journey through the API.
from fastapi.testclient import TestClient


# @step browser
def browser(app, origin: str, ip: str) -> TestClient:
    # TestClient keeps a cookie jar like a browser does. We add the headers a browser always sends.
    return TestClient(app, base_url=origin, follow_redirects=False, headers={"origin": origin, "x-forwarded-for": ip})
# @end


# @step journey
# Alice's whole life with the service: sign up, verify, sign in, add a second factor,
# sign out, sign in with the code, then forget her password and reset it.
def alice_journey(b: TestClient, outbox: list, code_for) -> list[str]:
    log = []

    def step(name, res, want):
        log.append(f"{name}: {res.status_code}")
        assert res.status_code == want, f"{name} gave {res.status_code}, wanted {want}: {res.text}"
        return res

    email, password = "alice@example.com", "correct horse battery"
    step("sign up", b.post("/auth/sign-up", json={"name": "Alice", "email": email, "password": password}), 202)
    step("sign in before verifying", b.post("/auth/sign-in", json={"email": email, "password": password}), 403)
    verify = next(m for m in outbox if m["kind"] == "verify")
    step("verify email", b.post("/auth/verify-email", json={"token": verify["token"]}), 200)
    step("sign in", b.post("/auth/sign-in", json={"email": email, "password": password}), 200)
    step("who am I", b.get("/me"), 200)

    enrol = step("start two-factor", b.post("/auth/two-factor/enable", json={"password": password}), 200).json()
    step("confirm two-factor", b.post("/auth/two-factor/confirm", json={"code": code_for(enrol["totpURI"], 0)}), 200)
    step("sign out", b.post("/auth/sign-out"), 200)
    step("after sign out", b.get("/me"), 401)

    asked = step("sign in again", b.post("/auth/sign-in", json={"email": email, "password": password}), 200).json()
    log.append(f"asked for a code: {asked['two_factor']}")
    step("second factor", b.post("/auth/two-factor/verify", json={"code": code_for(enrol["totpURI"], 1)}), 200)
    step("protected route", b.post("/notes", json={"text": "hello"}), 201)

    step("forgot password", b.post("/auth/password/forgot", json={"email": email}), 200)
    reset = [m for m in outbox if m["kind"] == "reset"][-1]
    password = "a new passphrase for alice"
    step("reset password", b.post("/auth/password/reset", json={"token": reset["token"], "new_password": password}), 200)
    step("old session is gone", b.get("/me"), 401)
    step("sign in with new password", b.post("/auth/sign-in", json={"email": email, "password": password}), 200)
    return log
# @end
