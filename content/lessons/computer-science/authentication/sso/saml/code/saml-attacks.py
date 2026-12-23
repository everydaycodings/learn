# A model of a SAML 2.0 login: a signed assertion and the checks an app runs, in order. Not real XML: use a maintained SAML library in production. Standard library only.
import hashlib
import hmac

IDP = "https://login.example.com/idp"          # the identity provider's entity ID
SP = "https://app.example.com/saml/metadata"   # our entity ID: the audience an assertion must name
ACS = "https://app.example.com/saml/acs"       # our assertion consumer service: where the response is posted
KEY = b"idp-signing-key-4f9a2c"                # a MODEL: real SAML signs with the IdP's RSA or ECDSA private key and checks with its public key
NOW = 1700000000                               # the moment the assertion is made
ARRIVES = NOW + 5                              # the moment it reaches the app
SKEW = 30                                      # seconds of slack for clocks that disagree
REQ = "_9d2e41"                                # the AuthnRequest alice's login started with

# @step parse
def parse(text):
    """One element per line, two spaces per level, then name key=value ... Anything else is refused."""
    els = []
    for raw in text.split("\n"):
        if not raw.strip():
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        words = raw.strip().split(" ")
        depth = indent // 2
        too_deep = depth > (els[-1][0] + 1 if els else 0)
        if indent % 2 or too_deep or any("=" not in w for w in words[1:]):  # @note A line that is not well formed makes the whole document invalid.
            return None
        els.append((depth, words[0], [tuple(w.split("=", 1)) for w in words[1:]]))
    return els

def end(els, i):
    j = i + 1
    while j < len(els) and els[j][0] > els[i][0]:  # @note An element owns every line below it that is indented further.
        j += 1
    return j

def get(els, i, name, key):
    """The attribute `key` of the first element called `name` below element i."""
    for j in range(i + 1, end(els, i)):
        if els[j][1] == name:
            return dict(els[j][2]).get(key)
    return None
# @end

# @step canon
def line(el, base):
    return "  " * (el[0] - base) + " ".join([el[1]] + [f"{k}={v}" for k, v in el[2]])

def canon(els, i):
    """The exact text a signature covers: element i and everything below it, the Signature inside it left out."""
    out, j = [], i
    while j < end(els, i):
        if j > i and els[j][1] == "Signature":
            j = end(els, j)  # @note The enveloped-signature rule: a signature never covers itself.
            continue
        out.append(line(els[j], els[i][0]))  # @note The indent is counted from this element, so moving it deeper changes nothing.
        j += 1
    return "\n".join(out)
# @end

# @step sign
def digest_of(text):
    return hashlib.sha256(text.encode()).hexdigest()  # @note Step one of XML-DSig: a hash of the exact referenced element.

def sign(info):
    return hmac.new(KEY, info.encode(), hashlib.sha256).hexdigest()  # @note Step two: sign the small SignedInfo that holds the reference and the digest, not the document.
# @end

# @step issue
def issue(id="_a81c05", name="alice@example.com", role="editor", audience=SP, recipient=ACS, irt=REQ, at=NOW):
    """What the identity provider sends: a response holding one assertion, with its signature inside it."""
    off = at + 240
    body = [
        f"Assertion ID={id}",
        f"  Issuer Value={IDP}",
        f"  Subject NameID={name}",
        f"    SubjectConfirmationData Recipient={recipient} NotOnOrAfter={off}" + (f" InResponseTo={irt}" if irt else ""),
        f"  Conditions NotBefore={at - 60} NotOnOrAfter={off}",
        f"    Audience Value={audience}",
        f"  AuthnStatement AuthnInstant={at - 10}",
        f"  Attribute Name=role Value={role}",
    ]
    digest = digest_of(canon(parse("\n".join(body)), 0))  # @note Hash the assertion first, without any signature in it.
    signature = f"  Signature Reference={id} Digest={digest} SignatureValue={sign(f'Reference={id};Digest={digest}')}"
    head = "Response ID=_b30c77" + (f" InResponseTo={irt}" if irt else "") + f" Destination={ACS}"
    return "\n".join([head] + ["  " + l for l in [body[0], signature] + body[1:]])  # @note Then put the signature inside the assertion, as its first child.
# @end

# @step verify
def verify(text, now, pending, seen, allow_unsolicited):
    """Run every check in order and stop at the first that fails. Returns the rows, then the name and role, or None for both."""
    rows = []

    def refused(name, bad, ok=""):
        rows.append((name, "FAIL" if bad else "pass", bad or ok))
        return bool(bad)

    els = parse(text)
    if refused("parse", None if els and els[0][1] == "Response" else "not a response document", f"{len(els or [])} elements"):
        return rows, None, None
    ids = [dict(e[2])["ID"] for e in els if "ID" in dict(e[2])]
    dup = next((x for i, x in enumerate(ids) if x in ids[:i]), None)
    if refused("ids", f"ID {dup} appears twice" if dup else None, f"{len(ids)} IDs, all different"):  # @note A lookup by ID must find exactly one element, or two readers can pick different ones.
        return rows, None, None
    asserts = [i for i, e in enumerate(els) if e[1] == "Assertion"]
    shape = f"{len(asserts)} assertions" if len(asserts) != 1 else "the assertion is not a direct child of the response" if els[asserts[0]][0] != 1 else None
    if refused("shape", shape, "one assertion, depth 1"):
        return rows, None, None
    a = asserts[0]  # @note From here on the app reads this one element and nothing else in the document.
    sig = next((j for j in range(a + 1, end(els, a)) if els[j][1] == "Signature"), None)
    ref = dict(els[sig][2]).get("Reference") if sig else None
    if refused("reference", None if sig and ref == dict(els[a][2]).get("ID") else "the signature does not name this assertion", "signature inside the assertion names its ID"):
        return rows, None, None
    sig_attrs = dict(els[sig][2])
    digest = digest_of(canon(els, a))
    bad = "the digest does not fit the element" if digest != sig_attrs["Digest"] else None
    if not bad and not hmac.compare_digest(sign(f"Reference={ref};Digest={sig_attrs['Digest']}"), sig_attrs["SignatureValue"]):
        bad = "the signature value is wrong"  # @note Compare in constant time, like any secret check.
    if refused("signature", bad, "digest fits, signature value fits"):
        return rows, None, None
    issuer = get(els, a, "Issuer", "Value")
    if refused("issuer", None if issuer == IDP else f"issuer is {issuer}", IDP):
        return rows, None, None
    nb, na = int(get(els, a, "Conditions", "NotBefore")), int(get(els, a, "Conditions", "NotOnOrAfter"))
    conf = int(get(els, a, "SubjectConfirmationData", "NotOnOrAfter"))
    late = "not yet valid" if nb > now + SKEW else "expired" if now - SKEW >= na else "confirmation expired" if now - SKEW >= conf else None
    if refused("time", late, f"valid {nb} to {na}, now {now}, slack {SKEW} s"):  # @note NotOnOrAfter is the first moment it is no longer good, so a time equal to it fails.
        return rows, None, None
    aud = get(els, a, "Audience", "Value")
    if refused("audience", None if aud == SP else f"audience is {aud}", SP):
        return rows, None, None
    rcp = get(els, a, "SubjectConfirmationData", "Recipient")
    if refused("recipient", None if rcp == ACS else f"recipient is {rcp}", ACS):
        return rows, None, None
    irt = get(els, a, "SubjectConfirmationData", "InResponseTo")
    why = ("no InResponseTo: nobody asked for this" if not allow_unsolicited else None) if irt is None else None if irt in pending else f"we sent no request {irt}"
    if refused("reply", why, "no InResponseTo, IdP-initiated login allowed" if irt is None else f"request {irt} was ours"):  # @note A response must answer a request this browser's session made. Without one, only if IdP-initiated logins are on.
        return rows, None, None
    aid = dict(els[a][2])["ID"]
    if refused("replay", f"{aid} was already used" if aid in seen else None, f"{aid} is new"):  # @note The ID list is what stops a captured response with no request in it.
        return rows, None, None
    pending.discard(irt)  # @note A request is answered once.
    seen[aid] = na + SKEW  # @note Keep the ID until the assertion could no longer pass the time check, then forget it.
    role = next(dict(els[j][2])["Value"] for j in range(a + 1, end(els, a)) if els[j][1] == "Attribute" and dict(els[j][2])["Name"] == "role")
    return rows, get(els, a, "Subject", "NameID"), role

def outcome(rows, name, role):
    return f"accepted {name}" + (f" role={role}" if role else "") if name else f"refused {rows[-1][0]}: {rows[-1][2]}"
# @end

# @step attacks
MALLORY, MAIL = "_5c77e0", "mallory@example.com"

def wrapped():
    real = issue(id=MALLORY, name=MAIL, role="viewer").split("\n")  # @note Mallory has a genuine account, so the IdP really signed this assertion for him.
    evil = [l for l in issue(id="_evil01", role="admin").split("\n")[1:] if "Signature " not in l]  # @note A made-up assertion for alice, with no signature.
    return "\n".join([real[0]] + evil + ["  Extensions"] + ["  " + l for l in real[1:]])  # @note The made-up one goes where an app looks. The signed one is hidden one level deeper.

def digest_of_id(doc, id):
    els = parse(doc)
    i = next(i for i, e in enumerate(els) if ("ID", id) in e[2])
    return digest_of(canon(els, i))

def run(label, doc, times=1, allow=False):
    pending, seen = {REQ}, {}  # @note Each case starts from a fresh app state: one pending request, no used IDs.
    for _ in range(times):
        rows, name, role = verify(doc, ARRIVES, pending, seen, allow)
    print(f"{label:<23}: {outcome(rows, name, role)}")

print("moved into Extensions:", "digest unchanged" if digest_of_id(wrapped(), MALLORY) == digest_of_id(issue(id=MALLORY, name=MAIL, role="viewer"), MALLORY) else "digest changed")
run("alice, first post", issue())
run("wrapped assertion", wrapped())
run("duplicate ID", wrapped().replace("ID=_evil01", f"ID={MALLORY}"))
run("edited name", issue(id=MALLORY, name=MAIL, role="viewer").replace(MAIL, "alice@example.com"))
run("another app's audience", issue(audience="https://wiki.example.com/saml/metadata"))
run("another ACS URL", issue(recipient="https://staging.example.com/saml/acs"))
run("captured long ago", issue(at=NOW - 600))
run("posted twice", issue(), times=2)
run("IdP-initiated, off", issue(irt=None))
run("IdP-initiated, twice", issue(irt=None), times=2, allow=True)
run("pushed into alice", issue(id=MALLORY, name=MAIL, role="viewer", irt="_c5510e"))
# @end
