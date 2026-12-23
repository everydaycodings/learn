# The set-up FastAPI does not give you: the tables, password hashing, sessions, cookies, email, two-factor and OpenID Connect.
# Each piece is a small function, and the routes in authroutes.py only call them.
import base64
import hashlib
import secrets
import sqlite3
import time
import unicodedata
import urllib.parse
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Callable

import httpx2
import pyotp
from authlib.integrations.httpx_client import OAuth2Client
from cryptography.fernet import Fernet
from joserfc import jwt
from joserfc.jwk import KeySet
from pwdlib import PasswordHash


@dataclass(frozen=True)
class Settings:
    base_url: str  # the public origin, https in production
    secret: str  # at least 32 random bytes, from the environment: it encrypts the two-factor secrets
    db_path: str
    send_mail: Callable[[dict], None]  # a fake in tests, a real sender in production
    idp: dict | None = None  # {"discovery": url, "client_id": ..., "client_secret": ..., "transport": optional}
    session_ttl: int = 7 * 86400
    # The break-it lab turns these off one at a time. All of them stay on in production.
    require_verified: bool = True
    check_origin: bool = True
    cookie_httponly: bool = True
    limit_attempts: bool = True
    spend_totp_codes: bool = True


# @step database
# The tables from the design lesson, plus three small ones: spent codes, rate limits, and OpenID logins in progress.
SCHEMA = [
    """CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
        email_verified_at INTEGER,
        status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'active', 'locked', 'deleted')),
        created_at INTEGER NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        provider TEXT NOT NULL, subject TEXT NOT NULL, password_hash TEXT,
        UNIQUE (provider, subject), CHECK ((provider = 'password') = (password_hash IS NOT NULL)))""",
    """CREATE TABLE IF NOT EXISTS sessions (
        id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, auth_at INTEGER NOT NULL, ip TEXT, user_agent TEXT)""",
    """CREATE TABLE IF NOT EXISTS verification_tokens (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password', 'change_email', 'two_factor')),
        expires_at INTEGER NOT NULL, used_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0)""",
    """CREATE TABLE IF NOT EXISTS two_factor (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        secret_enc BLOB NOT NULL, confirmed_at INTEGER)""",
    """CREATE TABLE IF NOT EXISTS audit_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event TEXT NOT NULL, ip TEXT, at INTEGER NOT NULL)""",
    "CREATE TABLE IF NOT EXISTS used_totp (user_id TEXT NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, code))",
    "CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL)",
    """CREATE TABLE IF NOT EXISTS oidc_logins (
        state_hash TEXT PRIMARY KEY, nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER)""",
]


def connect(s: Settings) -> sqlite3.Connection:
    db = sqlite3.connect(s.db_path, isolation_level=None)  # autocommit: a transaction is explicit, see tx()
    db.execute("PRAGMA foreign_keys = ON")  # SQLite checks foreign keys only when asked, once per connection
    db.execute("PRAGMA journal_mode = WAL")
    return db


@contextmanager
def tx(db: sqlite3.Connection):
    db.execute("BEGIN IMMEDIATE")  # take the write lock now, so two requests cannot interleave
    try:
        yield
        db.execute("COMMIT")
    except BaseException:
        db.execute("ROLLBACK")
        raise


def now() -> int:
    return int(time.time())


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def new_token() -> tuple[str, str]:
    raw = secrets.token_urlsafe(32)  # 32 bytes from the operating system's generator
    return raw, sha256(raw)  # the raw one goes to the person, the hash goes in the table


def normalise_email(email: str) -> str:
    return unicodedata.normalize("NFKC", email).strip().lower()
# @end


# @step audit
# The event name, the user and the address. Never the password, a code or a token.
def audit(db: sqlite3.Connection, user_id: str | None, event: str, ip: str | None) -> None:
    db.execute("INSERT INTO audit_events (user_id, event, ip, at) VALUES (?, ?, ?, ?)", (user_id, event, ip, now()))
# @end


# @step build
def init_db(s: Settings) -> None:
    db = connect(s)
    for sql in SCHEMA:
        db.execute(sql)
    db.close()
# @end


# @step passwords
# pwdlib's recommended hasher is Argon2id with 64 MiB of memory, 3 passes and 4 lanes, in the standard string form.
hasher = PasswordHash.recommended()
MIN_LENGTH, MAX_LENGTH = 10, 128


def hash_password(password: str) -> str:
    return hasher.hash(unicodedata.normalize("NFKC", password))


# Verifying an unknown address against this takes as long as a real check, so the reply time does not leak who exists.
DUMMY_HASH = hash_password("a password nobody has")


def check_password(password: str, stored: str | None) -> tuple[bool, str | None]:
    # Returns (matches, a new hash if the stored one used weaker settings than today's).
    return hasher.verify_and_update(unicodedata.normalize("NFKC", password), stored or DUMMY_HASH)
# @end


# @step email
def issue_token(db: sqlite3.Connection, s: Settings, user_id: str, purpose: str, ttl: int) -> str:
    raw, hashed = new_token()
    db.execute("INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, ?, ?)",
               (hashed, user_id, purpose, now() + ttl))
    return raw


def send_link(s: Settings, kind: str, to: str, token: str) -> None:
    path = {"verify": "verify-email", "reset": "reset-password"}[kind]
    s.send_mail({"kind": kind, "to": to, "token": token, "url": f"{s.base_url}/{path}?token={urllib.parse.quote(token)}"})


def consume_token(db: sqlite3.Connection, raw: str, purpose: str) -> str | None:
    # One statement checks and spends the token, so two requests cannot both win.
    row = db.execute(
        "UPDATE verification_tokens SET used_at = ? WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? RETURNING user_id",
        (now(), sha256(raw), purpose, now())).fetchone()
    return row[0] if row else None
# @end


# @step sessions
def create_session(db: sqlite3.Connection, s: Settings, user_id: str, ip: str | None, user_agent: str | None) -> str:
    raw, hashed = new_token()  # the browser gets raw, the table keeps only the hash
    t = now()
    db.execute("INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)",
               (hashed, user_id, t, t + s.session_ttl, t, ip, user_agent))
    return raw


def find_session(db: sqlite3.Connection, s: Settings, raw: str | None) -> dict | None:
    if not raw:
        return None
    row = db.execute(
        "SELECT u.id, u.email, u.name, se.expires_at FROM sessions se JOIN users u ON u.id = se.user_id "
        "WHERE se.id_hash = ? AND se.expires_at > ? AND u.status = 'active'", (sha256(raw), now())).fetchone()
    if not row:
        return None
    if row[3] - now() < s.session_ttl - 86400:  # push the expiry forward at most once a day
        db.execute("UPDATE sessions SET expires_at = ? WHERE id_hash = ?", (now() + s.session_ttl, sha256(raw)))
    return {"id": row[0], "email": row[1], "name": row[2]}


def end_session(db: sqlite3.Connection, raw: str | None) -> None:
    if raw:
        db.execute("DELETE FROM sessions WHERE id_hash = ?", (sha256(raw),))


def end_all_sessions(db: sqlite3.Connection, user_id: str) -> None:
    db.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
# @end


# @step cookies
SESSION_COOKIE = "__Host-session"  # __Host-: the browser insists on Secure, Path=/ and no Domain
CHALLENGE_COOKIE = "__Host-two-factor"
STATE_COOKIE = "__Host-oidc"


def cookie_args(s: Settings, max_age: int) -> dict:
    # Starlette's defaults are Secure off and HttpOnly off. We set every flag ourselves.
    return {"max_age": max_age, "path": "/", "secure": True, "httponly": s.cookie_httponly, "samesite": "lax"}
# @end


# @step csrf
def same_origin(s: Settings, method: str, origin: str | None, fetch_site: str | None) -> bool:
    # Used for every request that changes something. SameSite=Lax is the first fence, this is the second.
    if method in ("GET", "HEAD", "OPTIONS") or not s.check_origin:
        return True
    if fetch_site not in (None, "same-origin", "none"):
        return False
    return origin in (None, s.base_url)
# @end


# @step limits
def allow(db: sqlite3.Connection, s: Settings, key: str, limit: int, window: int) -> bool:
    # A fixed window per key. The key is the route plus the client address.
    if not s.limit_attempts:
        return True
    t = now()
    with tx(db):
        row = db.execute("SELECT count, window_start FROM rate_limits WHERE key = ?", (key,)).fetchone()
        if not row or t - row[1] >= window:
            db.execute("INSERT OR REPLACE INTO rate_limits VALUES (?, 1, ?)", (key, t))
            return True
        if row[0] >= limit:
            return False
        db.execute("UPDATE rate_limits SET count = count + 1 WHERE key = ?", (key,))
        return True
# @end


# @step two-factor
def _fernet(s: Settings) -> Fernet:
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(s.secret.encode()).digest()))  # authenticated encryption


def start_two_factor(db: sqlite3.Connection, s: Settings, user_id: str, email: str) -> str:
    secret = pyotp.random_base32()
    db.execute("INSERT OR REPLACE INTO two_factor (user_id, secret_enc, confirmed_at) VALUES (?, ?, NULL)",
               (user_id, _fernet(s).encrypt(secret.encode())))
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name="example.com")


def check_totp(db: sqlite3.Connection, s: Settings, user_id: str, code: str, confirm: bool = False) -> bool:
    row = db.execute("SELECT secret_enc, confirmed_at FROM two_factor WHERE user_id = ?", (user_id,)).fetchone()
    if not row or (row[1] is None) != confirm:
        return False
    secret = _fernet(s).decrypt(row[0]).decode()
    if not pyotp.TOTP(secret).verify(code, valid_window=1):  # this period and one either side
        return False
    if s.spend_totp_codes:
        db.execute("DELETE FROM used_totp WHERE at < ?", (now() - 120,))
        try:
            db.execute("INSERT INTO used_totp VALUES (?, ?, ?)", (user_id, code, now()))  # the primary key refuses a second use
        except sqlite3.IntegrityError:
            return False
    if confirm:
        db.execute("UPDATE two_factor SET confirmed_at = ? WHERE user_id = ?", (now(), user_id))
    return True


def has_two_factor(db: sqlite3.Connection, user_id: str) -> bool:
    return db.execute("SELECT 1 FROM two_factor WHERE user_id = ? AND confirmed_at IS NOT NULL", (user_id,)).fetchone() is not None
# @end


# @step oidc
def _http(s: Settings) -> httpx2.Client:
    return httpx2.Client(transport=s.idp.get("transport"))


def _client(s: Settings) -> OAuth2Client:
    return OAuth2Client(s.idp["client_id"], s.idp["client_secret"], scope="openid email profile",
                        redirect_uri=f"{s.base_url}/auth/oidc/callback", code_challenge_method="S256",
                        transport=s.idp.get("transport"))


def oidc_start(db: sqlite3.Connection, s: Settings) -> tuple[str, str]:
    meta = _http(s).get(s.idp["discovery"]).json()
    state, nonce, verifier = (secrets.token_urlsafe(24) for _ in range(3))
    db.execute("INSERT INTO oidc_logins (state_hash, nonce, verifier, expires_at) VALUES (?, ?, ?, ?)",
               (sha256(state), nonce, verifier, now() + 600))
    url, _ = _client(s).create_authorization_url(meta["authorization_endpoint"], state=state, nonce=nonce, code_verifier=verifier)
    return url, state


def oidc_finish(db: sqlite3.Connection, s: Settings, code: str, state: str, state_cookie: str | None) -> dict | None:
    # Returns the verified claims, or None. Every check here is one of the attacks in the tests.
    if not state_cookie or not secrets.compare_digest(state.encode(), state_cookie.encode()):
        return None  # the browser that comes back is not the browser that left
    row = db.execute("UPDATE oidc_logins SET used_at = ? WHERE state_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING nonce, verifier",
                     (now(), sha256(state), now())).fetchone()  # a state works once
    if not row:
        return None
    meta = _http(s).get(s.idp["discovery"]).json()
    token = _client(s).fetch_token(meta["token_endpoint"], code=code, code_verifier=row[1])
    keys = KeySet.import_key_set(_http(s).get(meta["jwks_uri"]).json())
    decoded = jwt.decode(token["id_token"], keys, algorithms=["ES256", "RS256"])  # the signature, against the provider's keys
    claims = jwt.JWTClaimsRegistry(
        iss={"essential": True, "value": meta["issuer"]},
        aud={"essential": True, "value": s.idp["client_id"]},
        nonce={"essential": True, "value": row[0]},
        exp={"essential": True}, sub={"essential": True})
    claims.validate(decoded.claims)
    return decoded.claims


def sign_in_with_idp(db: sqlite3.Connection, claims: dict) -> str | None:
    # An identity we know signs in. A new one links to a user only when the provider says the email is verified.
    account = db.execute("SELECT user_id FROM accounts WHERE provider = 'idp' AND subject = ?", (claims["sub"],)).fetchone()
    if account:
        return account[0]
    email = normalise_email(claims.get("email", ""))
    if not email or claims.get("email_verified") is not True:
        return None
    with tx(db):
        user = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if user:
            user_id = user[0]
            # Someone may have signed up with this address first, without ever proving the mailbox. Their password
            # must not survive the provider proving it, or they could sign in as the real owner.
            if db.execute("SELECT status FROM users WHERE id = ?", (user_id,)).fetchone()[0] == "unverified":
                db.execute("DELETE FROM accounts WHERE user_id = ? AND provider = 'password'", (user_id,))
                end_all_sessions(db, user_id)
                db.execute("UPDATE users SET status = 'active', email_verified_at = ? WHERE id = ?", (now(), user_id))
        else:
            user_id = secrets.token_urlsafe(16)
            db.execute("INSERT INTO users (id, name, email, email_verified_at, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)",
                       (user_id, claims.get("name", email), email, now(), now()))
        db.execute("INSERT INTO accounts (id, user_id, provider, subject) VALUES (?, ?, 'idp', ?)", (secrets.token_urlsafe(16), user_id, claims["sub"]))
    return user_id
# @end
