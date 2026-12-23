import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  csrf: { term: "Cross-site request forgery (CSRF)", definition: "A page on another site makes the victim's browser send a request to your site. The browser adds the victim's cookie by itself, so the request looks real." },
  cookie: { term: "Cookie", definition: "A small named value the server asks the browser to keep. The browser adds it to every later request to that server, whoever started the request." },
  origin: { term: "Origin", definition: "Scheme, host and port: https://example.com and https://example.com:8443 are different origins. A browser lets a page read answers only from its own origin." },
  site: { term: "Site", definition: "Scheme plus registrable domain. https://blog.example.com and https://example.com are the same site but different origins. The registrable domain is found with the Public Suffix List." },
  psl: { term: "Public Suffix List", definition: "A list kept for browsers of names under which anyone can register, such as com, co.uk and github.io. One label more than a suffix is the registrable domain, so alice.github.io and bob.github.io are different sites." },
  samesite: { term: "SameSite", definition: "A cookie attribute that says when the browser may add the cookie to a request that starts on another site: Strict never, Lax only for a link or form that loads a whole page by a safe method such as GET, None always (and it needs Secure)." },
  safe: { term: "Safe method", definition: "GET, HEAD, OPTIONS and TRACE. They promise to only read. Every other method, such as POST, PUT, PATCH and DELETE, may change something." },
  simple: { term: "Simple request", definition: "A cross-origin request the browser sends at once, with no permission step: GET, HEAD or POST, only harmless headers, and a body type that an HTML form could also send." },
  preflight: { term: "Preflight", definition: "An OPTIONS request the browser sends first before an unusual cross-origin request, to ask the server whether the real request may be sent. The real request goes only if the answer agrees." },
  cors: { term: "CORS", definition: "Cross-origin resource sharing: headers by which a server tells browsers which other origins may read its answers, and which unusual requests it will accept." },
  synchronizer: { term: "Synchronizer token", definition: "A secret random value the server stores with the session, puts in every form it renders, and compares when the form comes back." },
  doublesubmit: { term: "Double-submit cookie", definition: "The token is sent twice, once in a cookie and once in the form or a header, and the server checks that it fits, instead of looking it up in a table." },
  hmac: { term: "HMAC", definition: "A tag computed from a message and a secret key. Only someone with the key can make a tag that fits a given message." },
  constanttime: { term: "Constant-time comparison", definition: "Comparing two values in a way whose running time does not depend on how many leading characters match." },
  fetchmeta: { term: "Fetch Metadata", definition: "Request headers that begin with Sec-Fetch-. The browser fills them in and a script cannot change them. Sec-Fetch-Site says same-origin, same-site, cross-site or none." },
  referer: { term: "Referer", definition: "A header with the address of the page that led to the request (the name is spelled wrongly in the standard, and everyone kept it). Sites and browsers can leave it out." },
  logincsrf: { term: "Login CSRF", definition: "The attacker makes the victim's browser log in as the attacker, with the attacker's own account. What the victim then types in is saved where the attacker can read it." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain in plain words why a forged request works, and what stops it.",
    minutes: 12,
    learned: [
      "A browser adds a site's cookie by where the request goes, not by who started it.",
      "A page on evil.example can make Alice's browser post to example.com, but it cannot read the answer.",
      "SameSite=Lax stops cross-site form posts. A secret token or a check of where the request came from covers what it leaves open.",
    ],
    review: [
      { id: "q1", question: "Alice is logged in to example.com and opens evil.example. Why does her browser add her example.com cookie to a request that the evil page starts?", options: ["The evil page read the cookie and copied it", "Browsers add a cookie because of where the request goes, not because of who started it", "example.com asked evil.example to send it", "Cookies are shared between all open tabs"], answer: 1, why: "The browser holds a cookie for example.com and the request goes to example.com. It does not ask which page started the request. The evil page never sees the cookie." },
      { id: "q2", question: "Why can the evil page not read the secret token from example.com and put it in its own form?", options: ["The browser lets a page read answers only from its own origin", "The token is encrypted", "The token changes every second", "Forms cannot hold tokens"], answer: 0, why: "Reading the answer from example.com would need a request that is allowed to cross origins, and example.com allows none. The token reaches only pages that example.com itself serves." },
      { id: "q3", question: "Which request does a cookie with SameSite=Lax stay off?", options: ["A link click from evil.example that loads GET /account", "A form post from evil.example", "A form post from a page on example.com itself"], answer: 1, why: "Lax sends the cookie on a link click (a top-level navigation by a safe method) and on anything from the same site. A cross-site form post is neither." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow what a page can send, how site differs from origin, and where SameSite stops.",
    minutes: 13,
    learned: [
      "A simple request is sent at once. CORS decides what the page may read, and gates only unusual requests.",
      "Site is scheme plus registrable domain. Sibling subdomains are the same site, so SameSite does not separate them.",
      "Lax leaves open a GET that changes something, and a sibling subdomain. Each defence covers a different gap.",
    ],
    review: [
      { id: "q1", question: "A page on evil.example calls fetch with a POST and a JSON body to example.com. What does the browser do first?", options: ["Sends the POST at once", "Sends an OPTIONS request and sends the POST only if the answer allows it", "Refuses to send anything"], answer: 1, why: "A JSON content type is not one that a plain form can send, so the request is not simple. The browser sends a preflight first. If example.com sends no CORS headers, the POST is never sent." },
      { id: "q2", question: "Which pair of pages is same-site but not same-origin?", options: ["https://blog.example.com and https://example.com", "http://example.com and https://example.com", "https://alice.github.io and https://bob.github.io"], answer: 0, why: "The scheme is the same and both have the registrable domain example.com. A different scheme makes a different site, and github.io is on the Public Suffix List, so each user there is a site of their own." },
      { id: "q3", question: "Why does SameSite=Lax not make a token unnecessary?", options: ["Lax blocks every GET", "A sibling subdomain is same-site, and a GET that changes something is let through", "Lax works only in one browser"], answer: 1, why: "Lax compares sites, and blog.example.com and example.com are one site. It also sends the cookie on a link click, so a state change on GET is open." },
      { id: "q4", question: "example.com sends no CORS headers at all. A page on evil.example submits a plain form post to it. What happens?", options: ["The request is sent and runs, and the page cannot read the answer", "The browser blocks it", "The request is sent without cookies"], answer: 0, why: "A form post is a simple request. CORS only controls reading the answer. The cookie question is SameSite's job, not CORS's." },
    ],
  },
  {
    id: "build",
    title: "Build the defences",
    promise: "Write the checks that refuse a missing, wrong or borrowed token, and the decision from the request's headers.",
    minutes: 14,
    learned: [
      "One token per session, compared in constant time, with missing and empty refused first.",
      "A signed double-submit token binds an HMAC to the session, so a planted cookie fails.",
      "A decision function works down a list: method, Sec-Fetch-Site, Origin, Referer, and a rule when all are missing.",
    ],
    review: [
      { id: "q1", question: "Why must the server refuse an empty submitted token before comparing?", options: ["Empty strings are slow to compare", "When nothing was issued the stored token is also empty, and two empty strings are equal", "Browsers never send empty fields"], answer: 1, why: "A comparison that says equal for two empty strings would accept a request that carries no token at all, for a session that has none." },
      { id: "q2", question: "Why is the tag computed over the session id as well as the random value?", options: ["To make the token longer", "So that a token made for another session, such as the attacker's own, does not fit", "So that the token expires"], answer: 1, why: "An attacker can get a perfectly good token for their own session. Without the session id in the tag, it would work for Alice too." },
      { id: "q3", question: "A sibling subdomain plants the cookie csrf=planted and submits a form that says csrf=planted. Which defence accepts it?", options: ["Naive double-submit", "Signed double-submit", "Synchronizer token"], answer: 0, why: "The naive check only asks whether cookie and field agree, and the attacker made them agree. The signed token needs a tag that fits Alice's session, and the synchronizer token needs the value stored on the server." },
    ],
  },
  {
    id: "expert",
    title: "Use it, break it",
    promise: "Choose a defence for a real app, set up the one your framework gives you, and know which attacks each one misses.",
    minutes: 14,
    learned: [
      "Which defence fits which kind of app, and what Django, Rails, Next.js, Spring, Express and Go do by default.",
      "No defence stops a state change on GET once Lax lets the cookie through, and none stops XSS on your own site.",
      "What to do with missing headers, and why login needs protecting too.",
    ],
    review: [
      { id: "q1", question: "The app changes money on GET /transfer. With SameSite=Lax cookies, which defence in the break-it lab stops the link-click attack?", options: ["The synchronizer token", "Fetch Metadata, strict", "None of them: they skip GET, so the fix is to stop changing state on GET", "The origin check"], answer: 2, why: "Every defence in the lab is let off for safe methods, because safe methods are meant to change nothing. With Lax the cookie arrives on the link click, so the attack gets through all seven rows." },
      { id: "q2", question: "A strict Fetch Metadata policy gets a POST with Sec-Fetch-Site: same-site from blog.example.com. What does it do?", options: ["Allows it, because the site is the same", "Refuses it, because only same-origin and none pass", "Falls back to the Referer"], answer: 1, why: "Same-site includes every sibling subdomain, and one weak subdomain would then open the main site. The policy allows it only when every subdomain is as trusted as the main site." },
      { id: "q3", question: "A POST arrives with no Sec-Fetch-Site, no Origin and no Referer. What do OWASP and Go's CrossOriginProtection each do?", options: ["Both refuse", "Both allow", "OWASP refuses unless another defence succeeds, Go allows (it assumes a non-browser request)"], answer: 2, why: "OWASP says missing headers are not evidence of a same-origin request. Go's documentation says a request with neither header is assumed to be same-origin or not from a browser, and allows it." },
      { id: "q4", question: "An attacker has an XSS hole on example.com itself. Which defence in this lesson helps?", options: ["The synchronizer token", "The signed double-submit token", "Fetch Metadata", "None of them: the script runs on the real origin"], answer: 3, why: "OWASP says XSS can defeat all CSRF mitigations. The script runs inside example.com, so it can read the token, its requests are same-origin, and the browser adds the cookie." },
    ],
  },
]

const references: Reference[] = [
  { title: "OWASP Cross-Site Request Forgery Prevention Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html", note: "The order of defences, the signed double-submit cookie, Fetch Metadata and the rule for missing headers." },
  { title: "MDN: Sec-Fetch-Site header", href: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site", note: "The four values, that scripts cannot set it, and that it is in all major browsers since March 2023." },
  { title: "MDN: Cross-Origin Resource Sharing (CORS)", href: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS", note: "Simple requests, preflight and what CORS does and does not stop." },
  { title: "Go: net/http CrossOriginProtection", href: "https://pkg.go.dev/net/http#CrossOriginProtection", note: "Added in Go 1.25. Rejects non-safe cross-origin browser requests using Sec-Fetch-Site, and Origin against Host as a fallback." },
  { title: "Chromium: SameSite FAQ", href: "https://www.chromium.org/updates/same-site/faq", note: "The temporary Lax+POST exception for cookies up to two minutes old." },
]

export const meta: LessonMeta = { langs, code: ["csrf-token", "origin-check"], exercises: ["state-changing", "relation", "check-token", "signed-check", "referer-origin", "decide"], levels, glossary, references }
