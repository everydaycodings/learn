// Should the server act on a request that changes something? Decide from the method, Sec-Fetch-Site, Origin and Referer, and say why.
// Go standard library only. A missing header is an empty string. The same rules as Go 1.25's CrossOriginProtection, plus the Referer and a strict answer when nothing is sent.
package main

import (
	"fmt"
	"regexp"
	"strings"
)

const app = "https://example.com"

type policy struct {
	sameSiteOK  bool
	trusted     []string
	noHeadersOK bool
}

var originRe = regexp.MustCompile(`^(https?://[^/?#]+)`)

func originOf(url string) string { return originRe.FindString(strings.ToLower(url)) }

func in(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

func decide(method, site, origin, referer string, p policy) (bool, string) {
	// @step safe
	if in([]string{"GET", "HEAD", "OPTIONS", "TRACE"}, method) {
		return true, "safe method, nothing to protect" // @note These methods promise not to change anything, so there is nothing to forge. This only holds if the app keeps that promise.
	}
	// @end
	// @step fetch-metadata
	if site != "" {
		switch {
		case site == "same-origin":
			return true, "Sec-Fetch-Site: same-origin" // @note The browser fills this header in itself and a script cannot change it. It is the best signal there is: it says where the request started.
		case site == "none":
			return true, "Sec-Fetch-Site: none, typed by the user"
		case site == "same-site" && p.sameSiteOK:
			return true, "Sec-Fetch-Site: same-site, allowed by policy" // @note Same site includes sibling subdomains such as blog.example.com. Allow it only if every subdomain is as trusted as the main site.
		case origin != "" && in(p.trusted, origin):
			return true, "trusted origin " + origin
		}
		return false, "Sec-Fetch-Site: " + site // @note Anything else is refused, including values this code has never heard of.
	}
	// @end
	// @step origin
	if origin != "" {
		if origin == app {
			return true, "Origin matches" // @note The whole origin must be equal, not just the start of it: https://example.com.evil.example begins with ours.
		}
		if in(p.trusted, origin) {
			return true, "trusted origin " + origin
		}
		return false, "Origin is " + origin
	}
	// @end
	// @step referer
	if referer != "" {
		o := originOf(referer)
		if o == app {
			return true, "Referer is on this origin" // @note Only the origin part of the Referer is used. It can be missing, because a site or a browser can turn it off.
		}
		if o == "" {
			o = "not a URL"
		}
		return false, "Referer is " + o
	}
	// @end
	// @step fallback
	if p.noHeadersOK {
		return true, "no headers, assumed not a browser" // @note What Go does: a browser that sends neither header is one of the oldest, so the request is assumed to come from a script or a tool. It leaves a small gap.
	}
	return false, "no origin information" // @note What OWASP asks for: with nothing to go on, refuse unless a token was checked instead.
	// @end
}

func main() {
	look := app + ".evil.example"
	evil, blog, pay := "https://evil.example", "https://blog.example.com", "https://pay.example.org"
	cases := []struct {
		label                          string
		method, site, origin, referer string
		p                              policy
	}{
		{"evil link, GET", "GET", "cross-site", "", "", policy{}},
		{"same-origin form post", "POST", "same-origin", app, "", policy{}},
		{"cross-site form post", "POST", "cross-site", evil, "", policy{}},
		{"sibling subdomain, strict", "POST", "same-site", blog, "", policy{}},
		{"sibling subdomain, lenient", "POST", "same-site", blog, "", policy{sameSiteOK: true}},
		{"cross-site DELETE", "DELETE", "cross-site", evil, "", policy{}},
		{"unknown Sec-Fetch-Site", "POST", "bogus", app, "", policy{}},
		{"trusted partner", "POST", "cross-site", pay, "", policy{trusted: []string{pay}}},
		{"old browser, Origin ours", "POST", "", app, "", policy{}},
		{"old browser, Origin evil", "POST", "", evil, "", policy{}},
		{"Origin: null", "POST", "", "null", "", policy{}},
		{"Origin look-alike", "POST", "", look, "", policy{}},
		{"only a Referer, ours", "POST", "", "", app + "/account", policy{}},
		{"only a Referer, look-alike", "POST", "", "", look + "/", policy{}},
		{"no headers, strict", "POST", "", "", "", policy{}},
		{"no headers, assume not a browser", "POST", "", "", "", policy{noHeadersOK: true}},
	}
	for _, c := range cases {
		ok, why := decide(c.method, c.site, c.origin, c.referer, c.p)
		verdict := "refuse"
		if ok {
			verdict = "allow"
		}
		fmt.Printf("%-32s: %s (%s)\n", c.label, verdict, why)
	}
}
