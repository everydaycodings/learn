import base64
import hashlib
import sqlite3
import time
from urllib.parse import urlparse

from cryptography.fernet import Fernet, MultiFernet
from fastapi import FastAPI, Request

from app.authconfig import SCHEMA


# @step secret
# AUTH_SECRETS is a list, newest first, each with a version: "2:newvalue,1:oldvalue".
# Start with "1:value" on day one, so that rotating later is a change of settings and not a migration.
def secret_list(env: dict) -> list[tuple[int, str]]:
    out = []
    for entry in filter(None, env.get("AUTH_SECRETS", "").split(",")):
        version, _, value = entry.partition(":")
        out.append((int(version) if version.isdigit() else -1, value.strip()))
    return out


def check_secret(env: dict) -> list[str]:
    secrets = secret_list(env)
    if not secrets or any(v < 0 for v, _ in secrets):
        return ["secret: AUTH_SECRETS is missing or not in the form 2:new,1:old"]
    if len({v for v, _ in secrets}) < len(secrets):
        return ["secret: two secrets share a version number"]
    found = []
    for version, value in secrets:
        if len(value) < 32:
            found.append(f"secret: version {version} is shorter than 32 characters")
        elif len(set(value)) < 10:
            found.append(f"secret: version {version} has fewer than 10 different characters, so no random generator made it")
    return found
# @end


# @step mode
# FastAPI has no production switch of its own, so name one and refuse to guess.
def check_mode(env: dict) -> list[str]:
    return [] if env.get("APP_ENV") == "production" else [f'mode: APP_ENV is "{env.get("APP_ENV", "")}", not "production"']
# @end


# @step url
def _parse(text: str):
    try:
        url = urlparse(text)
        return url if url.scheme and url.hostname else None
    except ValueError:
        return None


def check_url(env: dict) -> list[str]:
    url = _parse(env.get("BASE_URL", ""))
    if not url:
        return ["url: BASE_URL is missing or not a web address"]
    if url.scheme != "https":
        return ["url: BASE_URL does not start with https://"]
    if url.hostname in ("localhost", "127.0.0.1", "::1"):
        return ["url: BASE_URL points at this machine"]
    return []


# Each trusted origin is one exact site. No "*", no plain http.
def check_origins(env: dict) -> list[str]:
    found = []
    for origin in (o.strip() for o in env.get("TRUSTED_ORIGINS", "").split(",") if o.strip()):
        if "*" in origin:
            found.append(f'origins: "{origin}" has a wildcard')
        elif not (_parse(origin) and _parse(origin).scheme == "https"):
            found.append(f'origins: "{origin}" is not an https address')
    return found
# @end


# @step cookies
def check_cookies(env: dict) -> list[str]:
    return ["cookies: COOKIE_SECURE turns the Secure flag off"] if env.get("COOKIE_SECURE", "").lower() in ("false", "0", "no", "off") else []
# @end


# @step mail
# A sender that prints to the console or drops mail would send no verification or reset links at all.
def check_mail(env: dict) -> list[str]:
    return ["mail: MAIL_SENDER is missing or a test sender"] if env.get("MAIL_SENDER", "").lower() in ("", "console", "test", "fake", "log") else []


def check_idp(env: dict) -> list[str]:
    if not env.get("IDP_DISCOVERY_URL"):
        return []
    found = [] if (_parse(env["IDP_DISCOVERY_URL"]) and _parse(env["IDP_DISCOVERY_URL"]).scheme == "https") else ["idp: IDP_DISCOVERY_URL is not an https address"]
    return found + ([] if env.get("IDP_CLIENT_ID") and env.get("IDP_CLIENT_SECRET") else ["idp: IDP_CLIENT_ID or IDP_CLIENT_SECRET is not set"])
# @end


# @step boot
# Every problem at once, named but never quoted: a message may name SECRET, and may not print it.
def problems(env: dict) -> list[str]:
    return [p for check in (check_secret, check_mode, check_url, check_origins, check_cookies, check_mail, check_idp) for p in check(env)]


def production_config(env: dict) -> dict:
    found = problems(env)
    if found:
        raise SystemExit("refusing to start:\n" + "\n".join(f"  - {p}" for p in found))
    secrets = secret_list(env)
    return {"base_url": env["BASE_URL"], "secret": secrets[0][1], "secrets": [v for _, v in secrets], "trusted_origins": [env["BASE_URL"]]}
# @end


# @step headers
# Browsers that have seen this once refuse plain http for a year. The proxy should send it too: this is the backstop.
def hsts(app: FastAPI) -> None:
    @app.middleware("http")
    async def add_hsts(request: Request, call_next):
        res = await call_next(request)
        res.headers["strict-transport-security"] = "max-age=31536000; includeSubDomains"
        return res
# @end


# @step rotate
# Rotation: re-encrypt what the old secret protects with the new one, then deploy the new secret.
# MultiFernet reads with any of the keys and writes with the first. Same key derivation as authconfig.py.
def _fernet(secret: str) -> Fernet:
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest()))


def reencrypt(db_path: str, secrets: list[str]) -> int:
    many = MultiFernet([_fernet(s) for s in secrets])  # newest first
    db = sqlite3.connect(db_path)
    rows = db.execute("SELECT user_id, secret_enc FROM two_factor").fetchall()
    for user_id, token in rows:
        db.execute("UPDATE two_factor SET secret_enc = ? WHERE user_id = ?", (many.rotate(token), user_id))
    db.commit()
    db.close()
    return len(rows)
# @end


# @step migrations
# Run the migrations as a deploy step, not at start-up, where two servers starting together would both try.
# At start-up only check that nothing is left to do.
def pending_tables(db: sqlite3.Connection) -> list[str]:
    have = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    wanted = [stmt.split("EXISTS ")[1].split(" ")[0].strip("(") for stmt in SCHEMA]
    return [t for t in wanted if t not in have]
# @end


# @step restore
# A backup holds the sessions that were signed out and the reset links that were already used.
# Restoring it brings them back, so after a restore end every session and every pending token.
def after_restore(db: sqlite3.Connection) -> None:
    db.execute("DELETE FROM sessions")
    db.execute("DELETE FROM verification_tokens")
    db.execute("INSERT INTO audit_events (event, at) VALUES ('restore', ?)", (int(time.time()),))
    db.commit()
# @end
