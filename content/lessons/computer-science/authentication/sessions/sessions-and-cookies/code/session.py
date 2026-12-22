# A session store with idle and absolute timeouts, a new id at login and rotation, and the Set-Cookie header. Standard library only.
# Time is a number of seconds passed in, so the output is the same on every run.
import re
import secrets

IDLE = 1800  # 30 minutes without use
ABSOLUTE = 28800  # 8 hours since login


# @step id
def real_id():
    return secrets.token_hex(16)  # @note 16 bytes from the operating system's secure generator: 128 bits, written as 32 hex characters. Never the random module.


def pretend_id(n):
    return "".join("%02x" % ((n * 37 + j * 11 + 5) % 256) for j in range(16))  # @note Only for this demo: a counter turned into 32 hex characters, so every run prints the same ids.


def well_formed(id):
    return isinstance(id, str) and re.fullmatch(r"[0-9a-f]{32}", id) is not None  # @note Anything that is not exactly 32 lowercase hex characters is refused before the store is even asked: empty, short, long, or a name like constructor.
# @end


class Store:
    def __init__(self, new_id):
        self.rows = {}  # id -> [user, created, seen]; user "" means nobody has logged in yet
        self.new_id = new_id

    # @step create
    def create(self, user, now):
        id = self.new_id()
        self.rows[id] = [user, now, now]  # @note The server keeps the facts. The browser only holds the id.
        return id
    # @end

    # @step lookup
    def lookup(self, id, now):
        if not well_formed(id):
            return None  # @note A bad shape never reaches the dictionary.
        row = self.rows.get(id)
        if row is None:
            return None  # @note Unknown id: nobody. Includes ids that were destroyed.
        user, created, seen = row
        if now - seen >= IDLE or now - created >= ABSOLUTE:  # @note Two clocks. Idle restarts at every use. Absolute never restarts. Reaching either limit ends the session.
            del self.rows[id]  # @note Remove the row, so an expired id cannot come back.
            return None
        row[2] = now  # @note A use restarts the idle clock, and only that one.
        return user
    # @end

    # @step rotate
    def rotate(self, id, now):
        user = self.lookup(id, now)
        if user is None:
            return None  # @note Only a live session can be rotated.
        old = self.rows.pop(id)  # @note The old id stops working at once.
        fresh = self.new_id()
        self.rows[fresh] = [user, old[1], now]  # @note created is copied, not reset. Otherwise rotating every few minutes would make the absolute limit never arrive.
        return fresh
    # @end

    # @step login
    def login(self, old_id, user, now):
        self.destroy(old_id)  # @note Whatever id the browser sent is thrown away, even if it looks fine. This is what stops session fixation.
        return self.create(user, now)  # @note A brand new id and a fresh absolute clock: logging in is a new start.
    # @end

    # @step destroy
    def destroy(self, id):
        self.rows.pop(id, None)  # @note Logout removes the row on the server. Clearing the cookie in the browser alone would leave the id working for anyone who copied it.

    def destroy_all(self, user):  # @note Log out everywhere: remove every row of one user, for example after a password change.
        gone = [id for id, row in self.rows.items() if row[0] == user]
        for id in gone:
            del self.rows[id]
        return len(gone)
    # @end


# @step cookie
def set_cookie(name, value, max_age, path, domain, secure, http_only, same_site):
    if not re.fullmatch(r"[A-Za-z0-9_-]+", name):
        raise ValueError("bad cookie name")
    if not re.fullmatch(r"[A-Za-z0-9._~+/=-]*", value):
        raise ValueError("bad cookie value")  # @note No semicolon, space, quote or line break in a value: that is how a header gets cut in two.
    if name.startswith("__Host-") and not (secure and path == "/" and domain == ""):
        raise ValueError("__Host- needs Secure, Path=/ and no Domain")  # @note The three rules browsers check for this prefix. The server keeps to them, so a mistake shows up in testing and not as a cookie that silently vanishes.
    if same_site == "None" and not secure:
        raise ValueError("SameSite=None needs Secure")  # @note Browsers ignore a SameSite=None cookie that is not Secure.
    h = "%s=%s; Max-Age=%d" % (name, value, max_age)
    if domain:
        h += "; Domain=" + domain
    if path:
        h += "; Path=" + path
    if secure:
        h += "; Secure"
    if http_only:
        h += "; HttpOnly"  # @note Scripts cannot read this cookie.
    if same_site:
        h += "; SameSite=" + same_site
    return h
# @end


def show(u):
    return "none" if u is None else "anonymous" if u == "" else u


n = 0


def next_id():
    global n
    n += 1
    return pretend_id(n)


store = Store(next_id)
print("real id from the secure generator: %d hex characters" % len(real_id()))
id = store.create("alice", 0)
print("alice logs in at t=0, id " + id)
print("Set-Cookie: " + set_cookie("__Host-sid", id, ABSOLUTE, "/", "", True, True, "Lax"))
for t in [600, 2000, 3800, 3900]:
    print("lookup t=%-5d : %s" % (t, show(store.lookup(id, t))))
anon = store.create("", 5000)
print("before login      : " + show(store.lookup(anon, 5001)))
logged = store.login(anon, "alice", 5100)
print("after login       : new id %s, old id %s, new id %s" % ("true" if logged != anon else "false", show(store.lookup(anon, 5101)), show(store.lookup(logged, 5101))))
rot = store.rotate(logged, 5200)
print("after rotate      : old id %s, new id %s" % (show(store.lookup(logged, 5201)), show(store.lookup(rot, 5201))))
busy = store.create("alice", 6000)
for t in range(7200, 6000 + 27600 + 1, 1200):
    store.lookup(busy, t)
print("used every 1200 s : at t=34900 " + show(store.lookup(busy, 34900)))
print("attacks on lookup")
for name, bad in [("empty id", ""), ("unknown id", "0" * 32), ("constructor", "constructor"), ("short id", rot[:8])]:
    print("  %-12s: %s" % (name, show(store.lookup(bad, 5300))))
store.destroy(rot)
print("after logout      : " + show(store.lookup(rot, 5400)))
print("Set-Cookie: " + set_cookie("__Host-sid", "", 0, "/", "", True, True, "Lax"))
store.create("alice", 0)
store.create("bob", 0)
store.create("alice", 0)
print("log out everywhere: %d removed, %d left" % (store.destroy_all("alice"), len(store.rows)))
print("cookie checks")
for name, args in [("Domain on __Host-", ("__Host-sid", id, 60, "/", "example.com", True, True, "Lax")), ("None without Secure", ("sid", id, 60, "/", "", False, True, "None")), ("semicolon in value", ("sid", "a;b", 60, "/", "", True, True, "Lax"))]:
    try:
        set_cookie(*args)
        print("  %-19s: accepted" % name)
    except ValueError as e:
        print("  %-19s: refused (%s)" % (name, e))
