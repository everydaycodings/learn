import hashlib
import hmac
import json
import math
import re
from datetime import datetime, timezone

from fastapi import FastAPI, Request


# @step event
# One security event is one line of JSON with five fields. There is no field for a body or a header,
# so there is nowhere to put a password. JSON escapes new lines, so a hostile value cannot fake a second event.
def who(secret: str, email: str) -> str:
    # The same email always gives the same 16 characters, but the log never holds the email.
    return hmac.new(secret.encode(), email.strip().lower().encode(), hashlib.sha256).hexdigest()[:16]


def line(event: str, ok: bool, who: str | None = None, ip: str | None = None, at: datetime | None = None) -> str:
    stamp = (at or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    return json.dumps({"at": stamp, "event": event, "who": who, "ip": ip, "ok": ok}, separators=(",", ":"))
# @end


# @step redact
# A backstop for free text you do not control: error messages, URLs, objects someone passed to a logger.
PRIVATE_KEY = re.compile(r"pass|token|secret|code|otp|cookie|authorization|session|key|url|link", re.I)


def _scrub(text: str) -> str:
    text = re.sub(r"([?&](?:[\w-]*(?:token|code|state|secret|key)[\w-]*)=)[^&\s\"]+", r"\1[redacted]", text, flags=re.I)  # ?token=...
    text = re.sub(r"(/reset-password/)[^/?\s\"]+", r"\1[redacted]", text, flags=re.I)  # the reset token travels in the path
    text = re.sub(r"(bearer\s+)[\w.~+/=-]+", r"\1[redacted]", text, flags=re.I)  # Authorization: Bearer ...
    return re.sub(r"((?:__Host-|__Secure-)?[\w-]*(?:session|two-factor)[\w-]*=)[^;\s\"]+", r"\1[redacted]", text, flags=re.I)  # cookie values


def redact(value):
    if isinstance(value, str):
        return _scrub(value)
    if isinstance(value, list):
        return [redact(v) for v in value]
    if isinstance(value, dict):
        return {k: "[redacted]" if PRIVATE_KEY.search(k) else redact(v) for k, v in value.items()}
    return value
# @end


# @step alerts
# Rules over the events of the last few minutes. The numbers are examples: set yours from your own normal traffic.
# A row is a dict with at (seconds), event, who, ip and ok.
def stuffing(rows: list[dict], now: float, window: int = 600, per_ip: int = 10, spread: int = 50) -> list[dict]:
    failed = [r for r in rows if r["event"] == "sign_in" and not r["ok"] and r["at"] > now - window and r["who"] and r["ip"]]
    by_ip: dict[str, set] = {}
    for r in failed:
        by_ip.setdefault(r["ip"], set()).add(r["who"])
    alerts = [{"kind": "stuffing", "ip": ip, "accounts": len(a)} for ip, a in by_ip.items() if len(a) >= per_ip]
    accounts = len({r["who"] for r in failed})  # a slow botnet: few tries from each of many addresses
    if accounts >= spread and len(by_ip) >= spread / 2:
        alerts.append({"kind": "spread", "accounts": accounts, "ips": len(by_ip)})
    return alerts


# Impossible travel: two successful sign-ins too far apart for the time between them. A place is (lat, lon, at).
def distance_km(a: tuple, b: tuple) -> float:
    lat1, lon1, lat2, lon2 = (math.radians(x) for x in (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))  # a sphere with Earth's mean radius


def impossible_travel(prev: tuple, now: tuple, max_kmh: float = 900) -> bool:
    km = distance_km(prev, now)
    hours = max((now[2] - prev[2]) / 3600, 1 / 60)  # never divide by zero
    return km > 500 and km / hours > max_kmh  # under 500 km is within the error of an address-to-place lookup
# @end


# @step plugin
# A middleware that runs after each route and writes one line, from the fields above and nothing else.
EVENTS = {
    "/auth/sign-up": "sign_up", "/auth/sign-in": "sign_in", "/auth/sign-out": "sign_out", "/auth/verify-email": "verify_email",
    "/auth/password/forgot": "reset_requested", "/auth/password/reset": "password_reset",
    "/auth/two-factor/enable": "two_factor_enable", "/auth/two-factor/confirm": "two_factor_verify", "/auth/two-factor/verify": "two_factor_verify",
}


def audit_log(app: FastAPI, secret: str, sink, clock=lambda: datetime.now(timezone.utc)) -> None:
    @app.middleware("http")
    async def record(request: Request, call_next):
        event = EVENTS.get(request.url.path)  # the path, never the query string: that is where tokens travel
        email = None
        if event and request.method == "POST":
            try:
                email = (await request.json()).get("email")
            except (ValueError, AttributeError):
                pass
        res = await call_next(request)
        if event:
            sink(line(event, res.status_code < 400, who(secret, email) if email else None, request.headers.get("x-forwarded-for"), clock()))
        return res
# @end
