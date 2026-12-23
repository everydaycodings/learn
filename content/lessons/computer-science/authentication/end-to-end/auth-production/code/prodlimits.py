import ipaddress
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.authconfig import normalise_email


# @step client-ip
# Which address is the person at? Believe the X-Forwarded-For header only when the connection
# came from a proxy you run. Then read the chain from the right: each proxy adds the address it saw,
# so the right end is the first one we can trust, and the left end is whatever the client wrote.
def _plain(text: str):
    ip = ipaddress.ip_address(text.strip())
    return ip.ipv4_mapped or ip if ip.version == 6 else ip  # an IPv4 address inside an IPv6 socket


def client_ip(forwarded: str | None, peer: str, trusted: list[str]) -> str:
    nets = [ipaddress.ip_network(t) for t in trusted]
    is_proxy = lambda ip: any(ip.version == n.version and ip in n for n in nets)  # noqa: E731
    try:
        peer_ip = _plain(peer)
    except ValueError:
        return peer  # not an address at all, such as "testclient"
    if not is_proxy(peer_ip):
        return str(peer_ip)  # not one of our proxies: the header is the client's own writing
    hops = [h for h in (forwarded or "").split(",") if h.strip()]
    for hop in reversed(hops):
        try:
            ip = _plain(hop)
        except ValueError:
            return str(peer_ip)  # junk in the chain: do not guess
        if not is_proxy(ip):
            return str(ip)
    return str(_plain(hops[0])) if hops else str(peer_ip)  # every hop was ours: an internal caller


class BehindProxy:
    """Wrap the app so that everything behind it sees one clean address in X-Forwarded-For."""

    def __init__(self, app, trusted: list[str]):
        self.app, self.trusted = app, trusted

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            peer = scope["client"][0] if scope.get("client") else "unknown"
            chain = ", ".join(v.decode() for k, v in scope["headers"] if k == b"x-forwarded-for")
            kept = [(k, v) for k, v in scope["headers"] if k != b"x-forwarded-for"]
            scope = {**scope, "headers": kept + [(b"x-forwarded-for", client_ip(chain, peer, self.trusted).encode())]}
        await self.app(scope, receive, send)
# @end


# @step throttle
# Slow the guesses, never lock the account. Five free failures for one address on one account,
# then 1, 2, 4, 8 ... seconds up to fifteen minutes. A correct sign-in clears the count.
FREE, CAP = 5, 900


def delay_for(failures: int) -> int:
    return 0 if failures < FREE else min(CAP, 2 ** (failures - FREE))


def _within(times, now, span):
    return [t for t in times if t > now - span]


class Throttle:
    # ponytail: in memory, so it counts per process. With several servers keep the same counters in Redis or the database.
    def __init__(self):
        self.pair, self.by_ip, self.by_account = {}, {}, {}

    def check(self, ip: str, account: str, now: float) -> dict:
        wait = max(0, self.pair.get((ip, account), (0, 0))[1] - now)
        ip_fails = _within(self.by_ip.get(ip, []), now, 600)
        ip_wait = ip_fails[0] + 600 - now if len(ip_fails) >= 20 else 0  # one address, twenty failures in ten minutes
        challenge = len(_within(self.by_account.get(account, []), now, 3600)) >= 20  # many addresses on one account
        retry_after = int(-(-max(wait, ip_wait) // 1))
        return {"allowed": retry_after == 0, "retry_after": retry_after, "challenge": challenge}  # challenge: ask for a second factor, but do not lock

    def fail(self, ip: str, account: str, now: float) -> None:
        n = self.pair.get((ip, account), (0, 0))[0] + 1
        self.pair[(ip, account)] = (n, now + delay_for(n))
        self.by_ip[ip] = _within(self.by_ip.get(ip, []), now, 600) + [now]
        self.by_account[account] = _within(self.by_account.get(account, []), now, 3600) + [now]

    def ok(self, ip: str, account: str) -> None:
        self.pair.pop((ip, account), None)
# @end


# @step plugin
# The FastAPI routes keep a simple per-address counter. This adds the account-aware throttle in front of sign-in.
def account_throttle(app: FastAPI, throttle: Throttle, clock=time.time) -> None:
    @app.middleware("http")
    async def guard(request: Request, call_next):
        if not (request.method == "POST" and request.url.path == "/auth/sign-in"):
            return await call_next(request)
        try:
            account = normalise_email(str((await request.json()).get("email", "")))
        except (ValueError, AttributeError):
            return await call_next(request)  # not our business: the route will say 422
        ip = request.headers.get("x-forwarded-for", "unknown")
        d = throttle.check(ip, account, clock())
        if not d["allowed"]:
            return JSONResponse({"error": f"Too many attempts. Try again in {d['retry_after']} seconds."}, status_code=429, headers={"retry-after": str(d["retry_after"])})
        res = await call_next(request)
        if res.status_code == 401:
            throttle.fail(ip, account, clock())
        elif res.status_code == 200:
            throttle.ok(ip, account)
        return res
# @end
