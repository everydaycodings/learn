# The tables of example.com's login system, and a proof that each constraint refuses what it should. Standard library only (sqlite3).
# The same SQL runs on Postgres with small changes (BLOB becomes BYTEA, the integers become timestamps).
import hashlib
import secrets
import sqlite3
import unicodedata

# @step people
SCHEMA = [
    """CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
        email_verified_at INTEGER,
        status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'active', 'locked', 'deleted')),
        created_at INTEGER NOT NULL
    )""",  # @note One row per person. The email is stored already normalised (lower case), so UNIQUE means one account per mailbox. The CHECK catches a caller that forgot to normalise. It is a contact address and never the login key: the key is the id.
    """CREATE TABLE accounts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        provider TEXT NOT NULL,
        subject TEXT NOT NULL,
        password_hash TEXT,
        UNIQUE (provider, subject),
        CHECK ((provider = 'password') = (password_hash IS NOT NULL))
    )""",  # @note One row per way to log in. A password is provider 'password' with the user id as subject. "Sign in with Google" is provider 'google' and the subject the provider sends (its stable id for the person). UNIQUE (provider, subject) means one outside identity belongs to one user. The CHECK says a password row has a hash and no other row does.
    "CREATE INDEX accounts_user ON accounts (user_id)",  # @note Postgres does not index a foreign key for you, and a cascade without an index scans the whole table. SQLite is the same.
# @end
# @step sessions
    """CREATE TABLE sessions (
        id_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
        auth_at INTEGER NOT NULL,
        ip TEXT,
        user_agent TEXT
    )""",  # @note The browser holds a random id. The table holds only its SHA-256 hash, so a copy of the database (a backup, an injection) contains no usable cookie. auth_at is when the person last proved who they are, which decides whether a sensitive action needs a fresh login. ip and user_agent are for the "your devices" page.
    "CREATE INDEX sessions_user ON sessions (user_id)",
    """CREATE TABLE verification_tokens (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password', 'change_email')),
        new_email TEXT,
        expires_at INTEGER NOT NULL,
        used_at INTEGER
    )""",  # @note The link in an email carries a random token. We keep its hash, what it is for, when it dies, and when it was used. A reset token cannot be spent as a verification token, because purpose is checked.
# @end
# @step secrets
    """CREATE TABLE two_factor (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        secret_enc BLOB NOT NULL,
        confirmed_at INTEGER
    )""",  # @note The authenticator-app secret has to be read back to check codes, so it cannot be hashed. It is stored encrypted, with a key kept outside the database. confirmed_at stays empty until the user types one valid code, so a half-finished setup never locks anyone out.
    """CREATE TABLE recovery_codes (
        code_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        used_at INTEGER
    )""",  # @note Recovery codes are passwords for the day the phone is lost, so they are hashed like tokens and each works once.
    """CREATE TABLE audit_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event TEXT NOT NULL,
        ip TEXT,
        at INTEGER NOT NULL
    )""",  # @note The record of what happened. Deleting a user must not delete the evidence, so this one table sets the user to NULL instead of cascading.
]
# @end


# @step open
def open_db():
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("PRAGMA foreign_keys = ON")  # @note SQLite checks foreign keys only when asked, once per connection. Without this line every ON DELETE CASCADE below silently does nothing.
    for sql in SCHEMA:
        db.execute(sql)
    return db
# @end


# @step helpers
def normalise_email(email):
    return unicodedata.normalize("NFKC", email).strip().lower()  # @note Compatibility-normalise (full-width letters become plain ones), trim, lower-case. This is the key. Do not strip "+tag" or dots: those rules belong to one provider, and the wrong rule merges two different people.


def sha256(text):
    return hashlib.sha256(text.encode()).hexdigest()  # @note A fast hash is right here: the input is 256 random bits, so there is nothing to guess and no reason to slow the attacker down. Passwords are different (see the password hashing lesson).


def new_token():
    raw = secrets.token_urlsafe(32)  # @note 32 bytes from the operating system's generator. This goes in the cookie or the email link and nowhere else.
    return raw, sha256(raw)  # @note This goes in the database.


def add_user(db, id, email, now):
    db.execute("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)", (id, normalise_email(email), now))


def add_account(db, id, user_id, provider, subject, password_hash=None):
    db.execute("INSERT INTO accounts (id, user_id, provider, subject, password_hash) VALUES (?, ?, ?, ?, ?)", (id, user_id, provider, subject, password_hash))


def add_session(db, user_id, hash, now, ttl=28800):
    db.execute("INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES (?, ?, ?, ?, ?)", (hash, user_id, now, now + ttl, now))


def add_token(db, user_id, hash, purpose, now, ttl=3600):
    db.execute("INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, ?, ?)", (hash, user_id, purpose, now + ttl))
# @end


# @step consume
def consume_token(db, raw, purpose, now):
    row = db.execute(
        "UPDATE verification_tokens SET used_at = ? WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? RETURNING user_id",
        (now, sha256(raw), purpose, now),
    ).fetchone()  # @note One statement checks and spends the token. Two requests at the same instant cannot both win, which a SELECT followed by an UPDATE would allow.
    return row[0] if row else None  # @note The user the token belongs to, or None for a wrong, used, expired or mis-purposed token. The caller cannot tell which, and neither can an attacker.
# @end


# @step prove
def refused(db, sql, args=()):
    try:
        db.execute(sql, args)
        return False
    except sqlite3.IntegrityError:  # @note Try the forbidden thing. Refused means the database said no.
        return True


def prove():
    db = open_db()
    add_user(db, "u-alice", "Alice@Example.com ", 0)
    add_account(db, "a1", "u-alice", "password", "u-alice", "$argon2id$demo")
    add_account(db, "a2", "u-alice", "google", "sub-9")
    add_user(db, "u-bob", "bob@example.com", 0)
    add_session(db, "u-alice", sha256("cookie-1"), 0)
    add_token(db, "u-alice", sha256("token-1"), "reset_password", 0)
    db.execute("INSERT INTO audit_events (user_id, event, at) VALUES (?, ?, ?)", ("u-alice", "signup", 0))
    proofs = [
        ("A second user with alice's email is refused", refused(db, "INSERT INTO users (id, email, created_at) VALUES ('u-x', 'alice@example.com', 0)")),
        ("An email that was not normalised is refused", refused(db, "INSERT INTO users (id, email, created_at) VALUES ('u-x', 'Carol@Example.com', 0)")),
        ("The same Google identity on a second user is refused", refused(db, "INSERT INTO accounts (id, user_id, provider, subject) VALUES ('a9', 'u-bob', 'google', 'sub-9')")),
        ("A password row without a hash is refused", refused(db, "INSERT INTO accounts (id, user_id, provider, subject) VALUES ('a9', 'u-bob', 'password', 'u-bob')")),
        ("A session for a user that does not exist is refused", refused(db, "INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u-nobody', 0, 10, 0)")),
        ("A session that ends before it starts is refused", refused(db, "INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u-bob', 10, 5, 10)")),
        ("A token with an invented purpose is refused", refused(db, "INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES ('h', 'u-bob', 'make_admin', 10)")),
        ("An unknown account status is refused", refused(db, "UPDATE users SET status = 'vip' WHERE id = 'u-bob'")),
    ]
    db.execute("DELETE FROM users WHERE id = ?", ("u-alice",))
    count = lambda t: db.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
    proofs.append(("Deleting alice removes her accounts, sessions and tokens", count("accounts") == 0 and count("sessions") == 0 and count("verification_tokens") == 0))  # @note The cascade at work: one DELETE, and nothing of hers is left that could log in.
    proofs.append(("Her audit events stay, with the user set to NULL", count("audit_events") == 1 and db.execute("SELECT user_id FROM audit_events").fetchone()[0] is None))
    return proofs
# @end
