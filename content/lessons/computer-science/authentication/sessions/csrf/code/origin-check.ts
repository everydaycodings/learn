// Should the server act on a request that changes something? Decide from the method, Sec-Fetch-Site, Origin and Referer, and say why.
// Node built-ins only. A missing header is null. The same rules as Go 1.25's CrossOriginProtection, plus the Referer and a strict answer when nothing is sent.
const APP = "https://example.com"
const SAFE = ["GET", "HEAD", "OPTIONS", "TRACE"]

const originOf = (url: string) => /^(https?:\/\/[^/?#]+)/.exec(url.toLowerCase())?.[1] ?? null

type Policy = { sameSiteOk?: boolean; trusted?: string[]; noHeadersOk?: boolean }

function decide(method: string, site: string | null, origin: string | null, referer: string | null, p: Policy = {}): [boolean, string] {
  const trusted = p.trusted ?? []
  // @step safe
  if (SAFE.includes(method)) return [true, "safe method, nothing to protect"] // @note These methods promise not to change anything, so there is nothing to forge. This only holds if the app keeps that promise.
  // @end
  // @step fetch-metadata
  if (site) {
    if (site === "same-origin") return [true, "Sec-Fetch-Site: same-origin"] // @note The browser fills this header in itself and a script cannot change it. It is the best signal there is: it says where the request started.
    if (site === "none") return [true, "Sec-Fetch-Site: none, typed by the user"]
    if (site === "same-site" && p.sameSiteOk) return [true, "Sec-Fetch-Site: same-site, allowed by policy"] // @note Same site includes sibling subdomains such as blog.example.com. Allow it only if every subdomain is as trusted as the main site.
    if (origin && trusted.includes(origin)) return [true, "trusted origin " + origin]
    return [false, "Sec-Fetch-Site: " + site] // @note Anything else is refused, including values this code has never heard of.
  }
  // @end
  // @step origin
  if (origin) {
    if (origin === APP) return [true, "Origin matches"] // @note The whole origin must be equal, not just the start of it: https://example.com.evil.example begins with ours.
    if (trusted.includes(origin)) return [true, "trusted origin " + origin]
    return [false, "Origin is " + origin]
  }
  // @end
  // @step referer
  if (referer) {
    const o = originOf(referer)
    if (o === APP) return [true, "Referer is on this origin"] // @note Only the origin part of the Referer is used. It can be missing, because a site or a browser can turn it off.
    return [false, "Referer is " + (o ?? "not a URL")]
  }
  // @end
  // @step fallback
  if (p.noHeadersOk) return [true, "no headers, assumed not a browser"] // @note What Go does: a browser that sends neither header is one of the oldest, so the request is assumed to come from a script or a tool. It leaves a small gap.
  return [false, "no origin information"] // @note What OWASP asks for: with nothing to go on, refuse unless a token was checked instead.
  // @end
}

const LOOKALIKE = APP + ".evil.example"
const CASES: [string, [string, string | null, string | null, string | null], Policy][] = [
  ["evil link, GET", ["GET", "cross-site", null, null], {}],
  ["same-origin form post", ["POST", "same-origin", APP, null], {}],
  ["cross-site form post", ["POST", "cross-site", "https://evil.example", null], {}],
  ["sibling subdomain, strict", ["POST", "same-site", "https://blog.example.com", null], {}],
  ["sibling subdomain, lenient", ["POST", "same-site", "https://blog.example.com", null], { sameSiteOk: true }],
  ["cross-site DELETE", ["DELETE", "cross-site", "https://evil.example", null], {}],
  ["unknown Sec-Fetch-Site", ["POST", "bogus", APP, null], {}],
  ["trusted partner", ["POST", "cross-site", "https://pay.example.org", null], { trusted: ["https://pay.example.org"] }],
  ["old browser, Origin ours", ["POST", null, APP, null], {}],
  ["old browser, Origin evil", ["POST", null, "https://evil.example", null], {}],
  ["Origin: null", ["POST", null, "null", null], {}],
  ["Origin look-alike", ["POST", null, LOOKALIKE, null], {}],
  ["only a Referer, ours", ["POST", null, null, APP + "/account"], {}],
  ["only a Referer, look-alike", ["POST", null, null, LOOKALIKE + "/"], {}],
  ["no headers, strict", ["POST", null, null, null], {}],
  ["no headers, assume not a browser", ["POST", null, null, null], { noHeadersOk: true }],
]
for (const [label, req, policy] of CASES) {
  const [ok, why] = decide(...req, policy)
  console.log(label.padEnd(32) + ": " + (ok ? "allow" : "refuse") + " (" + why + ")")
}
