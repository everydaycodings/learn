# HTTP Basic authentication (RFC 7617) for real: build the header, check it, then show what a captured copy gives away. Standard library only.
import base64
import hashlib
import hmac

USER, PASSWORD = "alice", "lantern-5e7b"
REALM = "example.com"

# @step header
def basic_header(user, password):
    return "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()  # @note user, a colon, the password, written as base64. Base64 only turns bytes into text. It hides nothing.
# @end

# @step server
def parse_basic(header):
    if not header or not header.startswith("Basic "):
        return None  # @note No header, or another scheme: the server cannot read it.
    try:
        text = base64.b64decode(header[6:], validate=True).decode()
    except ValueError:
        return None  # @note Bad base64 or bad text.
    user, colon, password = text.partition(":")  # @note Split at the first colon. A user-id has no colon, so a colon in the password stays in the password.
    return (user, password) if colon else None

def server(header):
    got = parse_basic(header)
    if got is None:
        return f'401 WWW-Authenticate: Basic realm="{REALM}", charset="UTF-8"'  # @note 401 plus a challenge: the server says which scheme to use. RFC 9110 requires this header on a 401.
    ok = hmac.compare_digest(got[0].encode(), USER.encode()) & hmac.compare_digest(got[1].encode(), PASSWORD.encode())  # @note Both parts compared in constant time, and both always compared.
    return "200 OK" if ok else "401 wrong user or password"  # @note The same message for a wrong user and a wrong password, so the reply does not say which exists.
# @end

# @step sniff
def sniff(captured):
    return base64.b64decode(captured[6:]).decode()  # @note The attacker needs no key. Anyone who copies the header reads user:password.
# @end

def answer(nonce):
    return hmac.new(PASSWORD.encode(), f"{REALM}|{USER}|{nonce}".encode(), hashlib.sha256).hexdigest()

spent = set()

# @step once
def challenge_login(nonce, response):
    if nonce in spent:
        return "already used"  # @note The same copy, sent again, meets a nonce that is already spent.
    spent.add(nonce)
    return "accepted" if hmac.compare_digest(answer(nonce).encode(), response.encode()) else "bad response"
# @end

# @step demo
sent = basic_header(USER, PASSWORD)
print("header sent          :", sent)
print("no header            :", server(None))
print("right password       :", server(sent))
print("wrong password       :", server(basic_header(USER, "guess")))
print("read from the wire   :", sniff(sent))  # @note A captured Basic header over plain HTTP is the password.
print("captured, sent again :", server(sent))  # @note Replay works: the header is the same every time.
print("password with colons :", "|".join(parse_basic(basic_header(USER, "a:b:c"))))
copy = answer("n-7f3a9c")
print("challenge, first try :", challenge_login("n-7f3a9c", copy))
print("challenge, copy sent :", challenge_login("n-7f3a9c", copy))  # @note The copy gives away no password and cannot be sent again.
# @end
