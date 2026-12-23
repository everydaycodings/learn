# An API that accepts Alice's bearer token: read the header, check the signature, then the expiry and the audience. Standard library only.
import base64, hashlib, hmac, json, re

KEY = b"example-api-signing-key-0123456789"  # In production this comes from a secrets manager, never from source code.
AUD = "api.example.com"  # this API's own name
NOW = 1700000000  # a fixed clock, passed in, so the output never changes


def b64(data):
    if isinstance(data, str):
        data = data.encode()
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def mac(text):
    return hmac.new(KEY, text.encode(), hashlib.sha256).digest()


# @step header
def bearer_of(header):
    m = re.fullmatch(r"Bearer +([A-Za-z0-9\-._~+/]+=*)", header or "", re.IGNORECASE)  # @note RFC 6750: the word Bearer, one or more spaces, then token characters. The scheme name is not case sensitive.
    return m.group(1) if m else None  # @note No match means no usable token, so the caller answers 401 and asks for credentials.
# @end


# @step sign
def sign(header, payload):
    text = f"{b64(header)}.{b64(payload)}"  # @note The signature covers these exact characters.
    return f"{text}.{b64(mac(text))}"


def issue(aud, exp):
    claims = f'{{"iss":"https://auth.example.com","sub":"alice","aud":"{aud}","scope":"read","iat":{NOW}{exp}}}'
    return sign('{"alg":"HS256","typ":"JWT"}', claims)
# @end


# @step verify
def unb64(part):
    raw = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)) if len(part) % 4 != 1 else b""
    return raw if b64(raw) == part else None  # @note Strict: text that does not encode back to itself is refused. This also rejects padding and stray characters.


def decode(part):
    raw = unb64(part)
    try:
        value = json.loads(raw) if raw is not None else None
    except ValueError:
        return None
    return value if isinstance(value, dict) else None


def verify(token, now):
    if token == "":
        return "empty token"  # @note An empty string is still a string. Say no before parsing anything.
    parts = token.split(".")
    header = decode(parts[0]) if len(parts) == 3 else None
    if header is None:
        return "malformed"
    if header.get("alg") != "HS256":
        return "algorithm"  # @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
    given = unb64(parts[2])
    if given is None or not hmac.compare_digest(given, mac(f"{parts[0]}.{parts[1]}")):  # @note Constant time. compare_digest returns False for different lengths instead of raising.
        return "bad signature"
    claims = decode(parts[1])  # @note Only now is the payload trusted enough to read.
    if claims is None:
        return "malformed"
    exp = claims.get("exp")
    if type(exp) is not int:
        return "bad exp"  # @note Missing, text, a fraction or true all fail.
    if now >= exp:
        return "expired"  # @note exp is the first second the token no longer works.
    if claims.get("aud") != AUD:
        return "wrong audience"  # @note A token made for another service must not work here, even with a real signature.
    return f"ok sub={claims.get('sub')} scope={claims.get('scope')}"


def respond(token, now):
    r = verify(token, now)
    return "200 " + r[3:] if r.startswith("ok ") else f"401 invalid_token (logged: {r})"  # @note The client is told only invalid_token. The reason goes to the server log, so an attacker learns nothing about which check failed.


def handle(header, now):
    token = bearer_of(header)
    return "401 no credentials" if token is None else respond(token, now)
# @end


# @step demo
def show(label, value):
    print(f"{label:<22}: {value}")


token = issue(AUD, f',"exp":{NOW + 900}')
h, p, s = token.split(".")
show("token length", str(len(token)))
show("genuine", handle(f"Bearer {token}", NOW))
show("lower-case scheme", handle(f"bearer {token}", NOW))
show("no header", handle(None, NOW))
show("wrong scheme", handle("Basic YWxpY2U6cGFzcw==", NOW))
show("empty token", respond("", NOW))
admin = b64(f'{{"iss":"https://auth.example.com","sub":"alice","aud":"{AUD}","scope":"admin","iat":{NOW},"exp":{NOW + 900}}}')
show("scope edited", handle(f"Bearer {h}.{admin}.{s}", NOW))  # @note Someone changed read to admin and kept the old signature.
show("alg none", handle(f"Bearer {b64('{\"alg\":\"none\",\"typ\":\"JWT\"}')}.{admin}.", NOW))  # @note A token that claims to need no signature at all.
show("899 seconds later", handle(f"Bearer {token}", NOW + 899))
show("900 seconds later", handle(f"Bearer {token}", NOW + 900))  # @note One second more and the same genuine token is refused.
show("other audience", handle(f"Bearer {issue('billing.example.com', f',\"exp\":{NOW + 900}')}", NOW))  # @note Signed with the right key, for a different service.
show("exp as text", handle(f"Bearer {issue(AUD, f',\"exp\":\"{NOW + 900}\"')}", NOW))
# @end
