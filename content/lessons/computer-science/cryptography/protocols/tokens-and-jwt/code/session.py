# The practical pattern: short-lived signed access tokens (Ed25519, with a kid), and opaque refresh tokens kept only as hashes.
import base64, hashlib, hmac, json, re
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

ISSUER, AUDIENCE, LEEWAY = "https://auth.example.test", "shop-api", 30


def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def b64d(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text):
        return None
    try:
        data = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except ValueError:
        return None
    return data if b64e(data) == text else None


def read_object(part):
    data = b64d(part)
    if data is None:
        return None
    try:
        value = json.loads(data.decode("utf-8"))
    except (ValueError, RecursionError):
        return None
    return value if isinstance(value, dict) else None


# @step keys
# The issuer's private seeds are RFC 8032 section 7.1 tests 1 and 2. Real keys come from a random generator and stay on the issuer.
SEEDS = {
    "k1": bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"),
    "k2": bytes.fromhex("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb"),
}
# What a server that checks tokens holds: public keys only, by key id. k2 signs now. k1 is retired but still listed, until its last token has expired.
KEY_SET = {
    "k1": bytes.fromhex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"),  # @note A fixed list inside our own code. The kid picks an entry from it. It is never a file name, a URL or a database query.
    "k2": bytes.fromhex("3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c"),
}


def issue(kid, header=None, payload=None):
    header = header or '{"alg":"EdDSA","kid":"%s","typ":"at+jwt"}' % kid  # @note typ at+jwt says this is an access token (RFC 9068). An ID token from the same issuer would carry a different typ.
    payload = payload or '{"iss":"https://auth.example.test","sub":"alice","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-%s"}' % kid
    signing_input = b64e(header.encode()) + "." + b64e(payload.encode())
    signature = Ed25519PrivateKey.from_private_bytes(SEEDS[kid]).sign(signing_input.encode())  # @note Ed25519 needs no hash choice and no random nonce. The same input always gives the same 64 bytes.
    return signing_input + "." + b64e(signature)
# @end


def verify(token, now, key_set):
    # @step verify
    parts = token.split(".")
    if len(parts) != 3:
        return "rejected: malformed"
    header, signature = read_object(parts[0]), b64d(parts[2])
    if header is None or signature is None:
        return "rejected: malformed"
    if header.get("alg") != "EdDSA":  # @note The algorithm is fixed by our key set, which holds only Ed25519 keys. A header that asks for HS256 or none is refused before any key is touched.
        return "rejected: algorithm"
    if header.get("typ") != "at+jwt":  # @note A signed ID token, or a token for another purpose, is refused here even though the issuer signed it.
        return "rejected: wrong type"
    kid = header.get("kid")
    public = key_set.get(kid) if isinstance(kid, str) else None  # @note A dictionary lookup in a fixed set. A kid we do not know is a rejection, never a reason to fetch anything.
    if public is None:
        return "rejected: unknown key"
    try:
        Ed25519PublicKey.from_public_bytes(public).verify(signature, (parts[0] + "." + parts[1]).encode())  # @note Raises InvalidSignature on any mismatch, including a signature of the wrong length.
    except InvalidSignature:
        return "rejected: bad signature"
    claims = read_object(parts[1])
    if claims is None:
        return "rejected: malformed"
    exp = claims.get("exp")
    if type(exp) is not int:
        return "rejected: bad exp"
    if now >= exp + LEEWAY:  # @note A short life is the revocation plan for access tokens: this one is good for 900 seconds.
        return "rejected: expired"
    if claims.get("iss") != ISSUER:
        return "rejected: wrong issuer"
    if claims.get("aud") != AUDIENCE:
        return "rejected: wrong audience"
    return f"accepted sub={claims.get('sub')}"
    # @end


# @step refresh
store = {}  # sha256 of a refresh token -> its record. The tokens themselves are never stored.
revoked = set()  # families of tokens that must stop working
issued = 0


def new_refresh(family):
    global issued
    issued += 1
    token = b64e(hashlib.sha256(b"demo refresh token %d" % issued).digest())  # @note Fixed here so the output repeats. A real server fills 32 bytes from the operating system's random generator (secrets.token_bytes).
    store[hashlib.sha256(token.encode()).hexdigest()] = {"family": family, "used": False}  # @note A plain SHA-256 is enough for a value with 256 bits of randomness: there is nothing to guess, so no salt or slow hash is needed. A stolen table cannot be turned back into tokens.
    return token


def rotate(token):
    record = store.get(hashlib.sha256(token.encode()).hexdigest())
    if record is None:
        return "rejected: unknown token", None
    if record["family"] in revoked:
        return "rejected: family revoked", None
    if record["used"]:  # @note A token that was already exchanged is being shown again. The honest client holds the newer one, so someone has a copy. Cancel the whole family.
        revoked.add(record["family"])
        return "rejected: reuse detected, family revoked", None
    record["used"] = True  # @note In a real database this is one atomic update (set used where used is false), or two requests at once could both win.
    new = new_refresh(record["family"])
    return f"accepted, token {issued} issued", new
# @end


# @step demo
NOW = 1700000300
t2, t1 = issue("k2"), issue("k1")
print("access k2          :", verify(t2, NOW, KEY_SET))
print("access k1          :", verify(t1, NOW, KEY_SET))  # @note Tokens signed with the old key keep working while it stays in the set.
print("k1 removed         :", verify(t1, NOW, {"k2": KEY_SET["k2"]}))  # @note After rotation is finished, the old key leaves the set and its tokens stop working.

# What someone who knows our public key could send. None of it gets in.
confused = b64e(b'{"alg":"HS256","kid":"k2","typ":"at+jwt"}') + "." + t2.split(".")[1]
mac = hmac.new(KEY_SET["k2"], confused.encode(), hashlib.sha256).digest()  # @note The public key is public, so anyone can use its bytes as an HMAC secret. A server that lets the header choose HS256 would accept this.
print("alg HS256 + pubkey :", verify(confused + "." + b64e(mac), NOW, KEY_SET))
print("alg none           :", verify(b64e(b'{"alg":"none","kid":"k2","typ":"at+jwt"}') + "." + t2.split(".")[1] + ".", NOW, KEY_SET))
print("kid ../../etc      :", verify(issue("k2", header='{"alg":"EdDSA","kid":"../../etc","typ":"at+jwt"}'), NOW, KEY_SET))
print("id token           :", verify(issue("k2", header='{"alg":"EdDSA","kid":"k2","typ":"id+jwt"}'), NOW, KEY_SET))
edited = t2.split(".")[0] + "." + b64e(b'{"iss":"https://auth.example.test","sub":"root","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-k2"}') + "." + t2.split(".")[2]
print("edited sub         :", verify(edited, NOW, KEY_SET))
print("expired            :", verify(t2, NOW + 700, KEY_SET))

r1 = new_refresh(family=1)
print("login              : token 1 issued, store holds", len(store), "record")
print("store key 1        :", hashlib.sha256(r1.encode()).hexdigest())
msg, r2 = rotate(r1)
print("rotate 1           :", msg)
msg, r3 = rotate(r2)
print("rotate 2           :", msg)
print("replay 1           :", rotate(r1)[0])  # @note The attacker, or the honest client, shows token 1 again after it was exchanged.
print("rotate 3           :", rotate(r3)[0])  # @note Token 3 was valid a moment ago. The family is revoked, so now the user has to sign in again.
print("random string      :", rotate("not-a-token")[0])
# @end
