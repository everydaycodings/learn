// Should the server act on a request that changes something? Decide from the method, Sec-Fetch-Site, Origin and Referer, and say why.
// C standard library only. A missing header is NULL. The same rules as Go 1.25's CrossOriginProtection, plus the Referer and a strict answer when nothing is sent.
#include <ctype.h>
#include <stdio.h>
#include <string.h>

static const char APP[] = "https://example.com";
typedef struct { int same_site_ok; const char *trusted; int no_headers_ok; } Policy;

/* copies the origin part of a URL, lower case, into out; leaves out empty when it is not a URL */
static void origin_of(char *out, size_t cap, const char *url) {
    out[0] = 0;
    char low[200];
    size_t n = strlen(url) < sizeof low - 1 ? strlen(url) : sizeof low - 1;
    for (size_t i = 0; i < n; i++) low[i] = (char)tolower((unsigned char)url[i]);
    low[n] = 0;
    size_t start = strncmp(low, "https://", 8) == 0 ? 8 : strncmp(low, "http://", 7) == 0 ? 7 : 0;
    if (!start) return;
    size_t end = start;
    while (low[end] && !strchr("/?#", low[end])) end++;
    if (end == start || end >= cap) return;
    memcpy(out, low, end);
    out[end] = 0;
}

static const char *why;

static int decide(const char *method, const char *site, const char *origin, const char *referer, Policy p) {
    static char buf[260];
    // @step safe
    const char *safe[] = {"GET", "HEAD", "OPTIONS", "TRACE"};
    for (int i = 0; i < 4; i++)
        if (strcmp(method, safe[i]) == 0) { why = "safe method, nothing to protect"; return 1; } /* @note These methods promise not to change anything, so there is nothing to forge. This only holds if the app keeps that promise. */
    // @end
    // @step fetch-metadata
    if (site && *site) {
        if (strcmp(site, "same-origin") == 0) { why = "Sec-Fetch-Site: same-origin"; return 1; } /* @note The browser fills this header in itself and a script cannot change it. It is the best signal there is: it says where the request started. */
        if (strcmp(site, "none") == 0) { why = "Sec-Fetch-Site: none, typed by the user"; return 1; }
        if (strcmp(site, "same-site") == 0 && p.same_site_ok) { why = "Sec-Fetch-Site: same-site, allowed by policy"; return 1; } /* @note Same site includes sibling subdomains such as blog.example.com. Allow it only if every subdomain is as trusted as the main site. */
        if (origin && p.trusted && strcmp(origin, p.trusted) == 0) { snprintf(buf, sizeof buf, "trusted origin %s", origin); why = buf; return 1; }
        snprintf(buf, sizeof buf, "Sec-Fetch-Site: %s", site); why = buf; return 0; /* @note Anything else is refused, including values this code has never heard of. */
    }
    // @end
    // @step origin
    if (origin && *origin) {
        if (strcmp(origin, APP) == 0) { why = "Origin matches"; return 1; } /* @note The whole origin must be equal, not just the start of it: https://example.com.evil.example begins with ours. */
        if (p.trusted && strcmp(origin, p.trusted) == 0) { snprintf(buf, sizeof buf, "trusted origin %s", origin); why = buf; return 1; }
        snprintf(buf, sizeof buf, "Origin is %s", origin); why = buf; return 0;
    }
    // @end
    // @step referer
    if (referer && *referer) {
        char o[200];
        origin_of(o, sizeof o, referer);
        if (strcmp(o, APP) == 0) { why = "Referer is on this origin"; return 1; } /* @note Only the origin part of the Referer is used. It can be missing, because a site or a browser can turn it off. */
        snprintf(buf, sizeof buf, "Referer is %s", *o ? o : "not a URL"); why = buf; return 0;
    }
    // @end
    // @step fallback
    if (p.no_headers_ok) { why = "no headers, assumed not a browser"; return 1; } /* @note What Go does: a browser that sends neither header is one of the oldest, so the request is assumed to come from a script or a tool. It leaves a small gap. */
    why = "no origin information"; return 0; /* @note What OWASP asks for: with nothing to go on, refuse unless a token was checked instead. */
    // @end
}

int main(void) {
    const char *look = "https://example.com.evil.example", *evil = "https://evil.example", *blog = "https://blog.example.com", *pay = "https://pay.example.org";
    struct { const char *label, *method, *site, *origin, *referer; Policy p; } cases[] = {
        {"evil link, GET", "GET", "cross-site", NULL, NULL, {0, NULL, 0}},
        {"same-origin form post", "POST", "same-origin", APP, NULL, {0, NULL, 0}},
        {"cross-site form post", "POST", "cross-site", evil, NULL, {0, NULL, 0}},
        {"sibling subdomain, strict", "POST", "same-site", blog, NULL, {0, NULL, 0}},
        {"sibling subdomain, lenient", "POST", "same-site", blog, NULL, {1, NULL, 0}},
        {"cross-site DELETE", "DELETE", "cross-site", evil, NULL, {0, NULL, 0}},
        {"unknown Sec-Fetch-Site", "POST", "bogus", APP, NULL, {0, NULL, 0}},
        {"trusted partner", "POST", "cross-site", pay, NULL, {0, pay, 0}},
        {"old browser, Origin ours", "POST", NULL, APP, NULL, {0, NULL, 0}},
        {"old browser, Origin evil", "POST", NULL, evil, NULL, {0, NULL, 0}},
        {"Origin: null", "POST", NULL, "null", NULL, {0, NULL, 0}},
        {"Origin look-alike", "POST", NULL, look, NULL, {0, NULL, 0}},
        {"only a Referer, ours", "POST", NULL, NULL, "https://example.com/account", {0, NULL, 0}},
        {"only a Referer, look-alike", "POST", NULL, NULL, "https://example.com.evil.example/", {0, NULL, 0}},
        {"no headers, strict", "POST", NULL, NULL, NULL, {0, NULL, 0}},
        {"no headers, assume not a browser", "POST", NULL, NULL, NULL, {0, NULL, 1}},
    };
    for (size_t i = 0; i < sizeof cases / sizeof cases[0]; i++) {
        int ok = decide(cases[i].method, cases[i].site, cases[i].origin, cases[i].referer, cases[i].p);
        printf("%-32s: %s (%s)\n", cases[i].label, ok ? "allow" : "refuse", why);
    }
    return 0;
}
