// Should the server act on a request that changes something? Decide from the method, Sec-Fetch-Site, Origin and Referer, and say why.
// Rust standard library only. A missing header is None. The same rules as Go 1.25's CrossOriginProtection, plus the Referer and a strict answer when nothing is sent.
const APP: &str = "https://example.com";

#[derive(Default)]
struct Policy {
    same_site_ok: bool,
    trusted: Vec<&'static str>,
    no_headers_ok: bool,
}

// the origin part of a URL, lower case, or None when it is not a URL
fn origin_of(url: &str) -> Option<String> {
    let low = url.to_lowercase();
    let start = if low.starts_with("https://") { 8 } else if low.starts_with("http://") { 7 } else { return None };
    let end = low[start..].find(|c| c == '/' || c == '?' || c == '#').map_or(low.len(), |i| start + i);
    if end == start { None } else { Some(low[..end].to_string()) }
}

fn decide(method: &str, site: Option<&str>, origin: Option<&str>, referer: Option<&str>, p: &Policy) -> (bool, String) {
    // @step safe
    if ["GET", "HEAD", "OPTIONS", "TRACE"].contains(&method) {
        return (true, "safe method, nothing to protect".into()); // @note These methods promise not to change anything, so there is nothing to forge. This only holds if the app keeps that promise.
    }
    // @end
    // @step fetch-metadata
    if let Some(s) = site.filter(|s| !s.is_empty()) {
        match s {
            "same-origin" => return (true, "Sec-Fetch-Site: same-origin".into()), // @note The browser fills this header in itself and a script cannot change it. It is the best signal there is: it says where the request started.
            "none" => return (true, "Sec-Fetch-Site: none, typed by the user".into()),
            "same-site" if p.same_site_ok => return (true, "Sec-Fetch-Site: same-site, allowed by policy".into()), // @note Same site includes sibling subdomains such as blog.example.com. Allow it only if every subdomain is as trusted as the main site.
            _ => {}
        }
        if let Some(o) = origin.filter(|o| p.trusted.contains(o)) {
            return (true, format!("trusted origin {}", o));
        }
        return (false, format!("Sec-Fetch-Site: {}", s)); // @note Anything else is refused, including values this code has never heard of.
    }
    // @end
    // @step origin
    if let Some(o) = origin.filter(|o| !o.is_empty()) {
        if o == APP {
            return (true, "Origin matches".into()); // @note The whole origin must be equal, not just the start of it: https://example.com.evil.example begins with ours.
        }
        if p.trusted.contains(&o) {
            return (true, format!("trusted origin {}", o));
        }
        return (false, format!("Origin is {}", o));
    }
    // @end
    // @step referer
    if let Some(r) = referer.filter(|r| !r.is_empty()) {
        let o = origin_of(r);
        if o.as_deref() == Some(APP) {
            return (true, "Referer is on this origin".into()); // @note Only the origin part of the Referer is used. It can be missing, because a site or a browser can turn it off.
        }
        return (false, format!("Referer is {}", o.unwrap_or_else(|| "not a URL".into())));
    }
    // @end
    // @step fallback
    if p.no_headers_ok {
        return (true, "no headers, assumed not a browser".into()); // @note What Go does: a browser that sends neither header is one of the oldest, so the request is assumed to come from a script or a tool. It leaves a small gap.
    }
    (false, "no origin information".into()) // @note What OWASP asks for: with nothing to go on, refuse unless a token was checked instead.
    // @end
}

fn main() {
    let look = "https://example.com.evil.example";
    let (evil, blog, pay) = ("https://evil.example", "https://blog.example.com", "https://pay.example.org");
    let cases: Vec<(&str, &str, Option<&str>, Option<&str>, Option<&str>, Policy)> = vec![
        ("evil link, GET", "GET", Some("cross-site"), None, None, Policy::default()),
        ("same-origin form post", "POST", Some("same-origin"), Some(APP), None, Policy::default()),
        ("cross-site form post", "POST", Some("cross-site"), Some(evil), None, Policy::default()),
        ("sibling subdomain, strict", "POST", Some("same-site"), Some(blog), None, Policy::default()),
        ("sibling subdomain, lenient", "POST", Some("same-site"), Some(blog), None, Policy { same_site_ok: true, ..Policy::default() }),
        ("cross-site DELETE", "DELETE", Some("cross-site"), Some(evil), None, Policy::default()),
        ("unknown Sec-Fetch-Site", "POST", Some("bogus"), Some(APP), None, Policy::default()),
        ("trusted partner", "POST", Some("cross-site"), Some(pay), None, Policy { trusted: vec![pay], ..Policy::default() }),
        ("old browser, Origin ours", "POST", None, Some(APP), None, Policy::default()),
        ("old browser, Origin evil", "POST", None, Some(evil), None, Policy::default()),
        ("Origin: null", "POST", None, Some("null"), None, Policy::default()),
        ("Origin look-alike", "POST", None, Some(look), None, Policy::default()),
        ("only a Referer, ours", "POST", None, None, Some("https://example.com/account"), Policy::default()),
        ("only a Referer, look-alike", "POST", None, None, Some("https://example.com.evil.example/"), Policy::default()),
        ("no headers, strict", "POST", None, None, None, Policy::default()),
        ("no headers, assume not a browser", "POST", None, None, None, Policy { no_headers_ok: true, ..Policy::default() }),
    ];
    for (label, method, site, origin, referer, p) in cases {
        let (ok, why) = decide(method, site, origin, referer, &p);
        println!("{:<32}: {} ({})", label, if ok { "allow" } else { "refuse" }, why);
    }
}
