# Shared by the FastAPI tests: a fake mailbox, a fake identity provider, and a clock-free TOTP.
import json
import time
import urllib.parse

import httpx2
import pyotp
import pytest
from joserfc import jwt
from joserfc.jwk import ECKey

from app.authclient import browser
from app.authconfig import Settings
from app.authroutes import create_app

BASE = "https://example.com"
IDP = "https://idp.example.test"
ME = "alice@example.com"
PW = "correct horse battery"


def code_for(otpauth: str, ahead: int = 0) -> str:
    secret = urllib.parse.parse_qs(urllib.parse.urlparse(otpauth).query)["secret"][0]
    return pyotp.TOTP(secret).at(time.time() + 30 * ahead)


class FakeIdp:
    """A small OpenID provider that is a WSGI app, so Authlib reaches it with no network."""

    def __init__(self):
        self.key = ECKey.generate_key("P-256", {"kid": "k1", "use": "sig", "alg": "ES256"})
        self.codes = {}
        self.sub, self.email, self.email_verified = "idp-user-1", ME, True
        self.issuer, self.nonce_override = IDP, None
        self.audience, self.lifetime, self.signer = "learn-client", 300, self.key

    def __call__(self, environ, start_response):
        path = environ["PATH_INFO"]
        query = {k: v[0] for k, v in urllib.parse.parse_qs(environ.get("QUERY_STRING", "")).items()}

        def reply(status, body, headers=()):
            start_response(status, [("content-type", "application/json"), *headers])
            return [json.dumps(body).encode()]

        if path == "/.well-known/openid-configuration":
            return reply("200 OK", {"issuer": IDP, "authorization_endpoint": f"{IDP}/authorize", "token_endpoint": f"{IDP}/token",
                                    "jwks_uri": f"{IDP}/jwks", "id_token_signing_alg_values_supported": ["ES256"]})
        if path == "/jwks":
            return reply("200 OK", {"keys": [self.key.as_dict(private=False)]})
        if path == "/authorize":
            code = f"code-{len(self.codes)}"
            self.codes[code] = {"nonce": query["nonce"], "challenge": query["code_challenge"]}
            back = f"{query['redirect_uri']}?code={code}&state={urllib.parse.quote(query['state'])}"
            return reply("302 Found", {}, [("location", back)])
        if path == "/token":
            form = {k: v[0] for k, v in urllib.parse.parse_qs(environ["wsgi.input"].read(int(environ["CONTENT_LENGTH"])).decode()).items()}
            entry = self.codes.pop(form.get("code"), None)  # a code works once
            import base64, hashlib
            challenge = base64.urlsafe_b64encode(hashlib.sha256(form.get("code_verifier", "").encode()).digest()).rstrip(b"=").decode()
            if not entry or challenge != entry["challenge"]:
                return reply("400 Bad Request", {"error": "invalid_grant"})
            t = int(time.time())
            claims = {"iss": self.issuer, "aud": self.audience, "sub": self.sub, "iat": t, "exp": t + self.lifetime,
                      "nonce": self.nonce_override or entry["nonce"], "email": self.email, "email_verified": self.email_verified, "name": "Alice"}
            id_token = jwt.encode({"alg": "ES256", "kid": "k1"}, claims, self.signer)
            return reply("200 OK", {"access_token": "at", "token_type": "Bearer", "expires_in": 300, "id_token": id_token})
        return reply("404 Not Found", {})


class Rig:
    def __init__(self, tmp_path, **flags):
        self.outbox, self.idp = [], FakeIdp()
        self.settings = Settings(
            base_url=BASE, secret="s" * 40, db_path=str(tmp_path / "auth.db"), send_mail=self.outbox.append,
            idp={"discovery": f"{IDP}/.well-known/openid-configuration", "client_id": "learn-client", "client_secret": "s3cret",
                 "transport": httpx2.WSGITransport(app=self.idp)}, **flags)
        self.app = create_app(self.settings)
        self.n = 0

    def browser(self, ip=None):
        self.n += 1
        return browser(self.app, BASE, ip or f"10.0.0.{self.n}")

    def alice(self, b=None):
        b = b or self.browser()
        b.post("/auth/sign-up", json={"name": "Alice", "email": ME, "password": PW})
        assert b.post("/auth/verify-email", json={"token": self.outbox[-1]["token"]}).status_code == 200
        return b

    def sign_in(self, b, password=PW):
        return b.post("/auth/sign-in", json={"email": ME, "password": password})

    def db(self):
        import sqlite3
        return sqlite3.connect(self.settings.db_path)

    def run(self, sql, *args):  # change a row behind the app's back, as a test needs to
        db = self.db()
        db.execute(sql, args)
        db.commit()
        db.close()


@pytest.fixture
def make_rig(tmp_path):
    n = 0

    def make(**flags):
        nonlocal n
        n += 1
        d = tmp_path / str(n)
        d.mkdir()
        return Rig(d, **flags)
    return make


@pytest.fixture
def rig(make_rig):
    return make_rig()
