# Should the server act on a request that changes something? Decide from the method, Sec-Fetch-Site, Origin and Referer, and say why.
# Python standard library only. A missing header is None. The same rules as Go 1.25's CrossOriginProtection, plus the Referer and a strict answer when nothing is sent.
import re

APP = "https://example.com"
SAFE = ("GET", "HEAD", "OPTIONS", "TRACE")

def origin_of(url):
    m = re.match(r"(https?://[^/?#]+)", url.lower())
    return m.group(1) if m else None

def decide(method, site, origin, referer, same_site_ok=False, trusted=(), no_headers_ok=False):
    # @step safe
    if method in SAFE:
        return True, "safe method, nothing to protect"  # @note These methods promise not to change anything, so there is nothing to forge. This only holds if the app keeps that promise.
    # @end
    # @step fetch-metadata
    if site:
        if site == "same-origin":
            return True, "Sec-Fetch-Site: same-origin"  # @note The browser fills this header in itself and a script cannot change it. It is the best signal there is: it says where the request started.
        if site == "none":
            return True, "Sec-Fetch-Site: none, typed by the user"
        if site == "same-site" and same_site_ok:
            return True, "Sec-Fetch-Site: same-site, allowed by policy"  # @note Same site includes sibling subdomains such as blog.example.com. Allow it only if every subdomain is as trusted as the main site.
        if origin in trusted:
            return True, "trusted origin " + origin
        return False, "Sec-Fetch-Site: " + site  # @note Anything else is refused, including values this code has never heard of.
    # @end
    # @step origin
    if origin:
        if origin == APP:
            return True, "Origin matches"  # @note The whole origin must be equal, not just the start of it: https://example.com.evil.example begins with ours.
        if origin in trusted:
            return True, "trusted origin " + origin
        return False, "Origin is " + origin
    # @end
    # @step referer
    if referer:
        o = origin_of(referer)
        if o == APP:
            return True, "Referer is on this origin"  # @note Only the origin part of the Referer is used. It can be missing, because a site or a browser can turn it off.
        return False, "Referer is " + (o or "not a URL")
    # @end
    # @step fallback
    if no_headers_ok:
        return True, "no headers, assumed not a browser"  # @note What Go does: a browser that sends neither header is one of the oldest, so the request is assumed to come from a script or a tool. It leaves a small gap.
    return False, "no origin information"  # @note What OWASP asks for: with nothing to go on, refuse unless a token was checked instead.
    # @end

LOOKALIKE = APP + ".evil.example"
CASES = [
    ("evil link, GET", ("GET", "cross-site", None, None), {}),
    ("same-origin form post", ("POST", "same-origin", APP, None), {}),
    ("cross-site form post", ("POST", "cross-site", "https://evil.example", None), {}),
    ("sibling subdomain, strict", ("POST", "same-site", "https://blog.example.com", None), {}),
    ("sibling subdomain, lenient", ("POST", "same-site", "https://blog.example.com", None), {"same_site_ok": True}),
    ("cross-site DELETE", ("DELETE", "cross-site", "https://evil.example", None), {}),
    ("unknown Sec-Fetch-Site", ("POST", "bogus", APP, None), {}),
    ("trusted partner", ("POST", "cross-site", "https://pay.example.org", None), {"trusted": ("https://pay.example.org",)}),
    ("old browser, Origin ours", ("POST", None, APP, None), {}),
    ("old browser, Origin evil", ("POST", None, "https://evil.example", None), {}),
    ("Origin: null", ("POST", None, "null", None), {}),
    ("Origin look-alike", ("POST", None, LOOKALIKE, None), {}),
    ("only a Referer, ours", ("POST", None, None, APP + "/account"), {}),
    ("only a Referer, look-alike", ("POST", None, None, LOOKALIKE + "/"), {}),
    ("no headers, strict", ("POST", None, None, None), {}),
    ("no headers, assume not a browser", ("POST", None, None, None), {"no_headers_ok": True}),
]
for label, req, policy in CASES:
    ok, why = decide(*req, **policy)
    print("%-32s: %s (%s)" % (label, "allow" if ok else "refuse", why))
