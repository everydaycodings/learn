# A Clear Key license server: read a license request, look up the keys, answer with a JWK Set. Rejects what it cannot trust.
import base64, json, re

KEYS = {"7c745cac571cf7d74128e25c83c9a84e": "8a2f2a112c8b2bb32350df1dc6e93ae1"}  # key ID -> content key, made up for this course

# @step base64url
def b64url_encode(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()  # @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.

def b64url_decode(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text) or len(text) % 4 == 1:
        return None  # @note Python's own decoder skips junk and accepts padding, so the text is checked first.
    raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    return raw if b64url_encode(raw) == text else None  # @note Encoding the result must give the text back, which also rules out non-zero spare bits.
# @end

# @step parse-request
def parse_request(text):
    try:
        req = json.loads(text)
    except ValueError:
        return None, "bad-json"
    if not isinstance(req, dict) or not isinstance(req.get("kids"), list) or not req["kids"] \
            or not all(isinstance(k, str) for k in req["kids"]) or not isinstance(req.get("type"), str):
        return None, "bad-shape"  # @note "kids" must be a non-empty list of strings and "type" a string.
    if req["type"] not in ("temporary", "persistent-license"):
        return None, "bad-type"  # @note These are the two MediaKeySessionType values.
    kids = []
    for k in req["kids"]:
        raw = b64url_decode(k)
        if raw is None or len(raw) != 16:
            return None, "bad-kid"  # @note A key ID is exactly 16 bytes, written in base64url without padding.
        kids.append(raw.hex())
    return (kids, req["type"]), None
# @end

# @step build-license
def serve(text):
    parsed, err = parse_request(text)
    if err:
        return None, err
    kids, session_type = parsed
    keys = []
    for kid in kids:
        if kid not in KEYS:
            return None, "unknown-kid"  # @note All or nothing: one unknown key ID refuses the whole request.
        keys.append({"kty": "oct", "k": b64url_encode(bytes.fromhex(KEYS[kid])), "kid": b64url_encode(bytes.fromhex(kid))})
    return json.dumps({"keys": keys, "type": session_type}, separators=(",", ":")), None  # @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
# @end

KID_B64 = b64url_encode(bytes.fromhex("7c745cac571cf7d74128e25c83c9a84e"))
UNKNOWN = b64url_encode(bytes.fromhex("00112233445566778899aabbccddeeff"))
print("kid b64url:", KID_B64)
print("kid back:", b64url_decode(KID_B64).hex())
request = '{"kids":["%s"],"type":"temporary"}' % KID_B64
print("request:", request)
license_text, _ = serve(request)
print("license:", license_text)
print("key back:", b64url_decode(json.loads(license_text)["keys"][0]["k"]).hex())
cases = [
    ("bad json", '{"kids":["%s"],"type":"temporary",}' % KID_B64),
    ("kids not a list", '{"kids":"%s","type":"temporary"}' % KID_B64),
    ("type permanent", '{"kids":["%s"],"type":"permanent"}' % KID_B64),
    ("padded kid", '{"kids":["%s=="],"type":"temporary"}' % KID_B64),
    ("unknown kid", '{"kids":["%s"],"type":"temporary"}' % UNKNOWN),
    ("mixed kids", '{"kids":["%s","%s"],"type":"temporary"}' % (KID_B64, UNKNOWN)),
    ("empty text", ""),
    ("not an object", "[]"),
    ("empty kids", '{"kids":[],"type":"temporary"}'),
    ("no type", '{"kids":["%s"]}' % KID_B64),
    ("kid in hex", '{"kids":["7c745cac571cf7d74128e25c83c9a84e"],"type":"temporary"}'),
]
for label, text in cases:
    print("refused %s: %s" % (label, serve(text)[1]))
