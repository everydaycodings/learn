# HTTP Digest authentication (RFC 7616) with qop=auth: the client's response, a server that stores only HA1 and refuses replays, and the RFC's own test vector. Standard library only.
import hashlib
import hmac

REALM, USER, PASSWORD = "example.com", "alice", "lantern-5e7b"
NONCE, CNONCE = "a41f90c3d27b6e58", "9c3e51a7"

def sha256(text):
    return hashlib.sha256(text.encode()).hexdigest()

def md5(text):
    return hashlib.md5(text.encode()).hexdigest()  # RFC 7616 keeps MD5 for old clients and marks it NOT RECOMMENDED.

# @step ha1
def ha1(h, user, realm, password):
    return h(f"{user}:{realm}:{password}")  # @note Everything the server needs to remember about alice. The realm is inside, so the same password gives a different value on another site.

def ha2(h, method, uri):
    return h(f"{method}:{uri}")  # @note This part ties the response to one method and page, so a response for GET /reports does not fit DELETE /reports.
# @end

# @step response
def response(h, h1, nonce, nc, cnonce, h2):
    return h(f"{h1}:{nonce}:{nc}:{cnonce}:auth:{h2}")  # @note The password never appears. The server's nonce, the client's own cnonce and the counter nc make every response new.

def client_response(h, user, realm, password, method, uri, nonce, nc, cnonce):
    return response(h, ha1(h, user, realm, password), nonce, nc, cnonce, ha2(h, method, uri))
# @end

# @step server
class Server:
    def __init__(self, h, users):
        self.h, self.users = h, users  # @note users maps a name to HA1. The password itself is never stored.
        self.issued, self.last = set(), {}

    def challenge(self, nonce):
        self.issued.add(nonce)  # @note A real server picks the nonce at random, and may expire it. It is fixed here so the output repeats.
        return f'Digest realm="{REALM}", qop="auth", algorithm=SHA-256, nonce="{nonce}"'

    def check(self, user, uri, nonce, nc, cnonce, resp, method="GET"):
        if nonce not in self.issued:
            return "401 stale nonce"  # @note Not issued, or let go: send a fresh challenge (RFC 7616 calls this stale).
        if len(nc) != 8 or any(c not in "0123456789abcdef" for c in nc) or int(nc, 16) == 0:
            return "401 bad response"
        if int(nc, 16) <= self.last.get(nonce, 0):
            return "401 replay"  # @note The count rises with every request on one nonce. A count that does not rise is a copy.
        if user not in self.users:
            return "401 unknown user"
        want = response(self.h, self.users[user], nonce, nc, cnonce, ha2(self.h, method, uri))
        if not hmac.compare_digest(want, resp):  # @note Constant-time comparison, as for any secret-derived value.
            return "401 bad response"
        self.last[nonce] = int(nc, 16)  # @note Counted only after a valid response, so a stranger cannot use up alice's counts with junk.
        return "200 OK"
# @end

# @step demo
def line(label, text):
    print(f"{label:<19}: {text}")

mufasa = ("Mufasa", "http-auth@example.org", "Circle of Life", "GET", "/dir/index.html", "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", "00000001", "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ")
line("rfc 7616 sha-256", client_response(sha256, *mufasa))  # @note The RFC 7616 section 3.9.1 example. The same code gives the published value.
line("rfc 7616 md5", client_response(md5, *mufasa))

h1 = ha1(sha256, USER, REALM, PASSWORD)
line("alice ha1", h1)
line("userhash", sha256(f"{USER}:{REALM}"))  # @note With userhash=true the client sends this in place of the name, so the name is not on the wire.
server = Server(sha256, {USER: h1})
line("challenge", server.challenge(NONCE))

def alice(nc, password=PASSWORD, nonce=NONCE):
    return server.check(USER, "/reports", nonce, f"{nc:08x}", CNONCE, client_response(sha256, USER, REALM, password, "GET", "/reports", nonce, f"{nc:08x}", CNONCE))

line("alice response", client_response(sha256, USER, REALM, PASSWORD, "GET", "/reports", NONCE, "00000001", CNONCE))
line("first request", alice(1))
line("sent again", alice(1))  # @note The same bytes a second time: the count did not rise.
line("next request", alice(2))
line("wrong password", alice(3, "guess"))
line("stranger, junk nc", server.check(USER, "/reports", NONCE, "ffffffff", CNONCE, "0" * 64))
line("alice, next count", alice(3))  # @note The junk did not spend count 3, so alice carries on.
line("unknown nonce", alice(1, nonce="n-never-issued"))
line("stolen ha1 only", server.check(USER, "/reports", NONCE, "00000004", "00ff00ff", response(sha256, h1, NONCE, "00000004", "00ff00ff", ha2(sha256, "GET", "/reports"))))  # @note Someone who holds HA1 needs no password: HA1 is all the response is made from.
# @end
