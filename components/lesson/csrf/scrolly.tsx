"use client"
// Level 2 figure: why the attack works, what a page can send, site versus origin, and what SameSite does. Every row comes from lib/csrf.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { APP, EVIL, SIBLING, cookieSent, needsPreflight, relation, type SameSite } from "@/lib/csrf"
import "./cf.css"

const yes = (v: boolean) => (v ? "yes" : "no")
const Tbl = ({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) => (
  <div className="cf-scroll">
    <table className="cf-tbl">
      <caption>{caption}</caption>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{r[0]}</th>{r.slice(1).map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
)
const rel = relation(EVIL, APP)

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "dest") {
    return (
      <div className="cf-fig">
        <Tbl
          caption="Three things a page on evil.example can do to example.com, when Alice's cookie has SameSite=None"
          head={["What the page does", "Browser adds Alice's cookie?", "Can the page read the answer?"]}
          rows={[
            [<code key="a">{"<form method=post action=…/transfer>"}</code>, yes(cookieSent("None", rel, "POST", true)), "No. Alice's browser shows the answer, not the page."],
            [<code key="b">{"<img src=…/delete?id=7>"}</code>, yes(cookieSent("None", rel, "GET", false)), "No. The picture fails to load, and the page cannot see why."],
            [<code key="c">{"fetch(url, {credentials: \"include\"})"}</code>, yes(cookieSent("None", rel, "POST", false)), "Only if example.com sends CORS headers that allow evil.example."],
          ]}
        />
        <p className="u-cap">The browser asks one question: where is this request going, and do I hold a cookie for that place? It does not ask who started it.</p>
      </div>
    )
  }
  if (show === "simple") {
    const R: [string, string, string | null, string[]][] = [
      ["An HTML form, the usual way", "POST", "application/x-www-form-urlencoded", []],
      ["fetch, POST with a text body", "POST", "text/plain", []],
      ["fetch, POST with a JSON body", "POST", "application/json", []],
      ["fetch, POST with an X-CSRF-Token header", "POST", "text/plain", ["X-CSRF-Token"]],
      ["fetch, DELETE", "DELETE", null, []],
    ]
    return (
      <div className="cf-fig">
        <Tbl
          caption="A page on another origin makes a request. When does the browser send it at once?"
          head={["The request", "Asks permission first (preflight)?", "What happens"]}
          rows={R.map(([name, m, ct, h]) => {
            const pre = needsPreflight(m, ct, h)
            return [name, yes(pre), pre ? "The browser sends OPTIONS first. The real request goes only if example.com agrees in its CORS headers." : "Sent at once. CORS only decides whether the page may read the answer."]
          })}
        />
        <p className="u-cap">CORS is a permission to read, plus a gate in front of unusual requests. A simple request is already gone before anyone is asked.</p>
      </div>
    )
  }
  if (show === "site") {
    const P: [string, string][] = [[APP, APP], [SIBLING, APP], ["https://example.com:8443", APP], ["http://example.com", APP], [EVIL, APP], ["https://alice.github.io", "https://bob.github.io"]]
    return (
      <div className="cf-fig">
        <Tbl caption="How the page that sends relates to the server it sends to" head={["Page", "Server", "Relation"]} rows={P.map(([a, b]) => [<span key="a" className="mono">{a}</span>, <span key="b" className="mono">{b}</span>, relation(a, b)])} />
        <p className="u-cap">Origin: scheme, host and port. Site: scheme and registrable domain, found with the Public Suffix List. github.io is on that list, so each user there is a site of their own.</p>
      </div>
    )
  }
  if (show === "lax") {
    const A: SameSite[] = ["None", "Lax", "Strict"]
    const R: [string, string, boolean, string][] = [
      ["A link click from evil.example (GET, loads a whole page)", EVIL, true, "GET"],
      ["A form post from evil.example", EVIL, true, "POST"],
      ["A picture or fetch from evil.example", EVIL, false, "GET"],
      ["A form post from blog.example.com", SIBLING, true, "POST"],
    ]
    return (
      <div className="cf-fig">
        <Tbl
          caption="Is Alice's cookie attached? Each column is one SameSite value"
          head={["The request", ...A]}
          rows={R.map(([name, from, top, m]) => [name, ...A.map((a) => yes(cookieSent(a, relation(from, APP), m, top)))])}
        />
        <p className="u-cap">Lax lets a link click through, so a GET that changes something is open. The sibling subdomain is the same site, so no SameSite value stops it.</p>
      </div>
    )
  }
  return (
    <div className="cf-fig">
      <ol className="cf-steps">
        <li><span className="cf-who">Token</span><span>A secret the server hands to its own pages. A page on another site cannot read it, so it cannot send it back.</span></li>
        <li><span className="cf-who">Origin</span><span>The browser adds where the request started. The server refuses other places.</span></li>
        <li><span className="cf-who">Fetch Metadata</span><span>The browser adds Sec-Fetch-Site, which says same-origin, same-site or cross-site. A script cannot change it.</span></li>
        <li><span className="cf-who">Custom header</span><span>For APIs: require a header such as X-CSRF-Token. A cross-site page cannot add it without a preflight.</span></li>
        <li><span className="cf-who">Ask again</span><span>For a very sensitive action, ask for the password or a code once more.</span></li>
      </ol>
      <p className="u-cap">Level 3 builds the first and third. Level 4 breaks all of them.</p>
    </div>
  )
}
export function CsrfScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
