# The HTTP app. FastAPI has no login system, so every route here calls a function from authconfig.py.
import secrets
import sqlite3

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from .authconfig import (
    CHALLENGE_COOKIE, MAX_LENGTH, MIN_LENGTH, SESSION_COOKIE, STATE_COOKIE, Settings, allow, audit, check_password,
    check_totp, connect, consume_token, cookie_args, create_session, end_all_sessions, end_session, find_session,
    hash_password, has_two_factor, init_db, issue_token, new_token, normalise_email, now, oidc_finish, oidc_start,
    same_origin, send_link, sha256, sign_in_with_idp, start_two_factor, tx,
)

router = APIRouter()
SAME_REPLY = {"error": "invalid email or password"}  # one message for an unknown address and a wrong password


# @step csrf
async def origin_check(request: Request, call_next):
    s: Settings = request.app.state.settings
    if not same_origin(s, request.method, request.headers.get("origin"), request.headers.get("sec-fetch-site")):
        return JSONResponse({"error": "cross-site request refused"}, status_code=403)
    return await call_next(request)
# @end


def settings(request: Request) -> Settings:
    return request.app.state.settings


def database(s: Settings = Depends(settings)):
    db = connect(s)
    try:
        yield db
    finally:
        db.close()


def client_ip(request: Request) -> str:
    # Behind one trusted proxy the last address is the one the proxy saw. Never trust the first: the client writes it.
    forwarded = request.headers.get("x-forwarded-for")
    return forwarded.split(",")[-1].strip() if forwarded else (request.client.host if request.client else "unknown")


def start_session(db, s: Settings, request: Request, response: Response, user_id: str) -> None:
    raw = create_session(db, s, user_id, client_ip(request), request.headers.get("user-agent"))
    response.set_cookie(SESSION_COOKIE, raw, **cookie_args(s, s.session_ttl))


# @step guard
# Put this in front of every route that needs a signed-in user. It checks the cookie against the table.
def current_user(request: Request, db: sqlite3.Connection = Depends(database), s: Settings = Depends(settings)) -> dict:
    user = find_session(db, s, request.cookies.get(SESSION_COOKIE))
    if not user:
        raise HTTPException(401, "sign in first")
    return user
# @end


class SignUp(BaseModel):
    name: str
    email: str
    password: str


class SignIn(BaseModel):
    email: str
    password: str


class Token(BaseModel):
    token: str


class Code(BaseModel):
    code: str


class Forgot(BaseModel):
    email: str


class Reset(BaseModel):
    token: str
    new_password: str


class Password(BaseModel):
    password: str


class Note(BaseModel):
    text: str


def check_length(password: str) -> None:
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        raise HTTPException(422, f"use {MIN_LENGTH} to {MAX_LENGTH} characters")


# @step sign-up
@router.post("/auth/sign-up", status_code=202)
def sign_up(body: SignUp, request: Request, db=Depends(database), s: Settings = Depends(settings)):
    ip = client_ip(request)
    if not allow(db, s, f"sign-up|{ip}", 5, 60):
        raise HTTPException(429, "too many attempts")
    check_length(body.password)
    email = normalise_email(body.email)
    hashed = hash_password(body.password)  # hashed even when the address exists, so the time does not tell
    reply = {"status": "check your email"}  # the same words for a new address and an existing one
    with tx(db):
        if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
            return reply
        user_id = secrets.token_urlsafe(16)
        db.execute("INSERT INTO users (id, name, email, created_at) VALUES (?, ?, ?, ?)", (user_id, body.name, email, now()))
        db.execute("INSERT INTO accounts (id, user_id, provider, subject, password_hash) VALUES (?, ?, 'password', ?, ?)",
                   (secrets.token_urlsafe(16), user_id, user_id, hashed))
        token = issue_token(db, s, user_id, "verify_email", 3600)
        audit(db, user_id, "sign_up", ip)
    send_link(s, "verify", email, token)
    return reply
# @end


# @step verify-email
@router.post("/auth/verify-email")
def verify_email(body: Token, request: Request, db=Depends(database), s: Settings = Depends(settings)):
    # A POST, not a GET: mail scanners open links, and a scanner must not be able to spend the token.
    with tx(db):
        user_id = consume_token(db, body.token, "verify_email")
        if not user_id:
            raise HTTPException(400, "this link is not valid any more")
        db.execute("UPDATE users SET status = 'active', email_verified_at = ? WHERE id = ? AND status = 'unverified'", (now(), user_id))
        audit(db, user_id, "verify_email", client_ip(request))
    return {"status": "verified"}
# @end


# @step sign-in
@router.post("/auth/sign-in")
def sign_in(body: SignIn, request: Request, response: Response, db=Depends(database), s: Settings = Depends(settings)):
    ip = client_ip(request)
    if not allow(db, s, f"sign-in|{ip}", 10, 60):
        raise HTTPException(429, "too many attempts")
    row = db.execute(
        "SELECT u.id, u.status, a.password_hash FROM users u JOIN accounts a ON a.user_id = u.id AND a.provider = 'password' WHERE u.email = ?",
        (normalise_email(body.email),)).fetchone()
    ok, upgraded = check_password(body.password, row[2] if row else None)  # checked even for an unknown address
    if not row or not ok or row[1] in ("locked", "deleted"):
        audit(db, row[0] if row else None, "sign_in_failed", ip)
        return JSONResponse(SAME_REPLY, status_code=401)
    user_id, status = row[0], row[1]
    if upgraded:
        db.execute("UPDATE accounts SET password_hash = ? WHERE user_id = ? AND provider = 'password'", (upgraded, user_id))
    if status == "unverified" and s.require_verified:
        audit(db, user_id, "sign_in_unverified", ip)
        return JSONResponse({"error": "verify your email first"}, status_code=403)
    if has_two_factor(db, user_id):
        raw, hashed = new_token()  # a ten-minute pass that only the code endpoint accepts, kept in its own cookie
        db.execute("INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, 'two_factor', ?)", (hashed, user_id, now() + 600))
        response.set_cookie(CHALLENGE_COOKIE, raw, **cookie_args(s, 600))
        audit(db, user_id, "sign_in_code_asked", ip)
        return {"two_factor": True}
    start_session(db, s, request, response, user_id)
    audit(db, user_id, "sign_in", ip)
    return {"two_factor": False}
# @end


# @step sign-out
@router.post("/auth/sign-out")
def sign_out(request: Request, response: Response, db=Depends(database), s: Settings = Depends(settings)):
    user = find_session(db, s, request.cookies.get(SESSION_COOKIE))
    end_session(db, request.cookies.get(SESSION_COOKIE))  # the row goes first: the cookie alone proves nothing
    audit(db, user["id"] if user else None, "sign_out", client_ip(request))
    response.delete_cookie(SESSION_COOKIE, path="/", secure=True, httponly=s.cookie_httponly, samesite="lax")
    return {"status": "signed out"}
# @end


# @step me
@router.get("/me")
def me(user: dict = Depends(current_user), db=Depends(database)):
    return {**user, "twoFactor": has_two_factor(db, user["id"])}
# @end


# @step notes
NOTES: dict[str, list[str]] = {}  # in memory for the example. Real code has a table with a user_id column.


@router.get("/notes")
def list_notes(user: dict = Depends(current_user)):
    return {"notes": NOTES.get(user["id"], [])}


@router.post("/notes", status_code=201)
def add_note(body: Note, user: dict = Depends(current_user)):
    NOTES.setdefault(user["id"], []).append(body.text[:200])
    return {"saved": True}
# @end


# @step reset
@router.post("/auth/password/forgot")
def forgot(body: Forgot, request: Request, db=Depends(database), s: Settings = Depends(settings)):
    ip = client_ip(request)
    if not allow(db, s, f"forgot|{ip}", 3, 60):
        raise HTTPException(429, "too many attempts")
    email = normalise_email(body.email)
    row = db.execute("SELECT id FROM users WHERE email = ? AND status = 'active'", (email,)).fetchone()
    if row:
        token = issue_token(db, s, row[0], "reset_password", 900)  # fifteen minutes
        send_link(s, "reset", email, token)
        audit(db, row[0], "reset_requested", ip)
    return {"status": "if that address has an account, we sent a link"}  # the same words either way


@router.post("/auth/password/reset")
def reset(body: Reset, request: Request, db=Depends(database), s: Settings = Depends(settings)):
    check_length(body.new_password)  # before the token is spent, so a too-short password costs nothing
    hashed = hash_password(body.new_password)
    with tx(db):
        user_id = consume_token(db, body.token, "reset_password")
        if not user_id:
            raise HTTPException(400, "this link is not valid any more")
        db.execute("UPDATE accounts SET password_hash = ? WHERE user_id = ? AND provider = 'password'", (hashed, user_id))
        end_all_sessions(db, user_id)  # whoever had the old password is signed out everywhere
        audit(db, user_id, "password_reset", client_ip(request))
    return {"status": "password changed"}
# @end


# @step totp
@router.post("/auth/two-factor/enable")
def enable_two_factor(body: Password, user: dict = Depends(current_user), db=Depends(database), s: Settings = Depends(settings)):
    row = db.execute("SELECT password_hash FROM accounts WHERE user_id = ? AND provider = 'password'", (user["id"],)).fetchone()
    if not row or not check_password(body.password, row[0])[0]:
        raise HTTPException(401, "wrong password")  # adding a factor is a sensitive action: ask for the password again
    if has_two_factor(db, user["id"]):
        raise HTTPException(409, "two-factor is already on")  # replacing a factor is a separate, guarded step
    return {"totpURI": start_two_factor(db, s, user["id"], user["email"])}


@router.post("/auth/two-factor/confirm")
def confirm_two_factor(body: Code, user: dict = Depends(current_user), db=Depends(database), s: Settings = Depends(settings)):
    if not check_totp(db, s, user["id"], body.code, confirm=True):
        raise HTTPException(401, "invalid code")
    audit(db, user["id"], "two_factor_enabled", None)
    return {"status": "two-factor is on"}


@router.post("/auth/two-factor/verify")
def verify_two_factor(body: Code, request: Request, response: Response, db=Depends(database), s: Settings = Depends(settings)):
    raw = request.cookies.get(CHALLENGE_COOKIE)
    row = raw and db.execute(
        "SELECT user_id, attempts FROM verification_tokens WHERE token_hash = ? AND purpose = 'two_factor' AND used_at IS NULL AND expires_at > ?",
        (sha256(raw), now())).fetchone()
    if not row or row[1] >= 5:
        raise HTTPException(401, "start again: sign in with your password")
    if not check_totp(db, s, row[0], body.code):
        db.execute("UPDATE verification_tokens SET attempts = attempts + 1 WHERE token_hash = ?", (sha256(raw),))  # five tries, then the pass is dead
        audit(db, row[0], "two_factor_failed", client_ip(request))
        raise HTTPException(401, "invalid code")
    consume_token(db, raw, "two_factor")
    start_session(db, s, request, response, row[0])
    response.delete_cookie(CHALLENGE_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    audit(db, row[0], "sign_in_two_factor", client_ip(request))
    return {"status": "signed in"}
# @end


# @step oidc
@router.get("/auth/oidc/start")
def oidc_begin(db=Depends(database), s: Settings = Depends(settings)):
    url, state = oidc_start(db, s)
    response = Response(status_code=302, headers={"location": url})
    response.set_cookie(STATE_COOKIE, state, **cookie_args(s, 600))  # ties the callback to this browser
    return response


@router.get("/auth/oidc/callback")
def oidc_callback(code: str, state: str, request: Request, db=Depends(database), s: Settings = Depends(settings)):
    try:
        claims = oidc_finish(db, s, code, state, request.cookies.get(STATE_COOKIE))
    except Exception:  # a bad signature, issuer, audience, nonce or code: the reply is the same
        claims = None
    user_id = sign_in_with_idp(db, claims) if claims else None
    if not user_id:
        audit(db, None, "oidc_failed", client_ip(request))
        return JSONResponse({"error": "sign-in failed"}, status_code=401)
    response = Response(status_code=302, headers={"location": "/"})
    start_session(db, s, request, response, user_id)
    response.delete_cookie(STATE_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    audit(db, user_id, "sign_in_oidc", client_ip(request))
    return response
# @end


# @step build
def create_app(s: Settings) -> FastAPI:
    init_db(s)
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)  # no public map of the API in production
    app.state.settings = s
    app.middleware("http")(origin_check)
    app.include_router(router)
    return app
# @end
