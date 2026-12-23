# The framework side of HTTP authentication: read a challenge that offers several schemes (RFC 9110), choose one, and answer Bearer requests with the right status and error (RFC 6750). Standard library only.
REALM = "example.com"
OFFER = 'Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8"'
TOKENS = {"t-9c1e": ("read", 2000), "t-31d0": ("read write", 500)}  # token -> (scopes, expires at)
NOW = 1000

# @step parse
def split_list(text):
    out, cur, in_q, i = [], "", False, 0
    while i < len(text):
        c = text[i]
        if in_q and c == "\\" and i + 1 < len(text):  # @note Inside quotes a backslash makes the next character plain, so \" does not end the string.
            cur += c + text[i + 1]
            i += 2
            continue
        if c == '"':
            in_q = not in_q
        if c == "," and not in_q:  # @note Commas split the list only outside quotes. The realm "example.com, staff" stays in one piece.
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
        i += 1
    out.append(cur.strip())
    return [p for p in out if p]

def unquote(v):
    if len(v) < 2 or v[0] != '"' or v[-1] != '"':
        return v
    out, i = "", 1  # @note Drop the quotes, and the backslash of each escape: the character after it is kept as it is.
    while i < len(v) - 1:
        if v[i] == "\\":
            i += 1
        out += v[i]
        i += 1
    return out

def parse_challenges(text):
    out = []
    for piece in split_list(text):
        name, eq, value = piece.partition("=")
        if eq and " " not in name.strip():  # @note No space before the equals sign: a parameter of the challenge before it.
            out[-1][1][name.strip().lower()] = unquote(value.strip())
        else:  # @note Otherwise a new challenge begins. The word before the first space is the scheme, and a parameter may follow it.
            scheme, _, first = piece.partition(" ")
            out.append((scheme, {}))
            if first:
                key, _, val = first.partition("=")
                out[-1][1][key.strip().lower()] = unquote(val.strip())
    return out

def pick(challenges, have_token):
    offered = [c[0].lower() for c in challenges]  # @note Scheme names are case-insensitive.
    for scheme in ("digest", "bearer", "basic"):  # @note The client goes by its own list, strongest first. RFC 9110 says to choose the most secure scheme it understands.
        if scheme in offered and (scheme != "bearer" or have_token):
            return scheme.capitalize()
    return None  # @note Only schemes the client does not know: it cannot log in.
# @end

# @step bearer
def challenge(*extra):
    return "Bearer " + ", ".join(f'{k}="{v}"' for k, v in (("realm", REALM),) + extra)

def bearer_reply(header, query, need):
    token = None
    if header is not None:
        scheme, _, token = header.partition(" ")
        if scheme.lower() != "bearer":  # @note Another scheme: the server says what it accepts, and gives no error code.
            return 401, challenge()
        if query is not None:  # @note Two ways to send a token in one request is a malformed request (RFC 6750 section 3.1).
            return 400, challenge(("error", "invalid_request"))
    elif query is not None:  # @note RFC 6750 allows access_token in the URL, RFC 9700 says clients must not use it, so this server refuses it. Logs, history and Referer headers would keep it.
        return 400, challenge(("error", "invalid_request"))
    if token is None:  # @note No credentials at all: 401 and the bare challenge. RFC 6750 says to leave out the error code, because nothing failed yet.
        return 401, challenge()
    if token not in TOKENS:
        return 401, challenge(("error", "invalid_token"))
    scopes, expires = TOKENS[token]
    if expires <= NOW:  # @note Expired is invalid_token too, and the client may fetch a new token and try again.
        return 401, challenge(("error", "invalid_token"), ("error_description", "The access token expired"))
    if need not in scopes.split(" "):  # @note A real token that lacks the scope is 403: a new login would not help. The scope that is needed goes into the challenge.
        return 403, challenge(("error", "insufficient_scope"), ("scope", need))
    return 200, None
# @end

# @step demo
def line(label, text):
    print(f"{label:<23}: {text}")

def show(label, reply):
    status, www = reply
    line(label, f"{status} " + (www if www else "OK"))

cs = parse_challenges(OFFER)
line("challenges", ", ".join(c[0] for c in cs))
line("basic realm", cs[1][1]["realm"])  # @note The comma and the space are part of the realm, not a separator.
line("basic charset", cs[1][1]["charset"])
line("no token, client uses", pick(cs, False))
line("with token, client uses", pick(cs, True))
line("only Negotiate offered", pick(parse_challenges("Negotiate"), True) or "none")
show("no credentials", bearer_reply(None, None, "read"))
show("unknown token", bearer_reply("Bearer t-nope", None, "read"))
show("expired token", bearer_reply("Bearer t-31d0", None, "read"))
show("token without scope", bearer_reply("Bearer t-9c1e", None, "write"))
show("good token", bearer_reply("Bearer t-9c1e", None, "read"))
show("token in the URL", bearer_reply(None, "t-9c1e", "read"))
show("header and URL", bearer_reply("Bearer t-9c1e", "t-9c1e", "read"))
show("Basic sent instead", bearer_reply("Basic YWxpY2U6", None, "read"))
# @end
