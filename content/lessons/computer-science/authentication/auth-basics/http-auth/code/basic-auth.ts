// The framework side of HTTP authentication: read a challenge that offers several schemes (RFC 9110), choose one, and answer Bearer requests with the right status and error (RFC 6750). Node built-ins only.
const REALM = "example.com"
const OFFER = 'Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8"'
const TOKENS: Record<string, [string, number]> = { "t-9c1e": ["read", 2000], "t-31d0": ["read write", 500] } // token -> [scopes, expires at]
const NOW = 1000

// @step parse
type Challenge = [string, Record<string, string>]

function splitList(text: string): string[] {
  const out: string[] = []
  let cur = "", inQ = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQ && c === "\\" && i + 1 < text.length) { cur += c + text[++i]; continue } // @note Inside quotes a backslash makes the next character plain, so \" does not end the string.
    if (c === '"') inQ = !inQ
    if (c === "," && !inQ) { out.push(cur.trim()); cur = "" } // @note Commas split the list only outside quotes. The realm "example.com, staff" stays in one piece.
    else cur += c
  }
  out.push(cur.trim())
  return out.filter((p) => p !== "")
}

function unquote(v: string): string {
  if (v.length < 2 || v[0] !== '"' || v[v.length - 1] !== '"') return v
  let out = ""
  for (let i = 1; i < v.length - 1; i++) { // @note Drop the quotes, and the backslash of each escape: the character after it is kept as it is.
    if (v[i] === "\\") i++
    out += v[i]
  }
  return out
}

function parseChallenges(text: string): Challenge[] {
  const out: Challenge[] = []
  const put = (c: Challenge, kv: string) => { const j = kv.indexOf("="); c[1][kv.slice(0, j).trim().toLowerCase()] = unquote(kv.slice(j + 1).trim()) }
  for (const piece of splitList(text)) {
    const i = piece.indexOf("=")
    if (i >= 0 && !piece.slice(0, i).trim().includes(" ")) put(out[out.length - 1], piece) // @note No space before the equals sign: a parameter of the challenge before it.
    else { // @note Otherwise a new challenge begins. The word before the first space is the scheme, and a parameter may follow it.
      const sp = piece.indexOf(" ")
      out.push([sp < 0 ? piece : piece.slice(0, sp), {}])
      if (sp >= 0) put(out[out.length - 1], piece.slice(sp + 1))
    }
  }
  return out
}

function pick(challenges: Challenge[], haveToken: boolean): string | null {
  const offered = challenges.map((c) => c[0].toLowerCase()) // @note Scheme names are case-insensitive.
  for (const scheme of ["digest", "bearer", "basic"]) { // @note The client goes by its own list, strongest first. RFC 9110 says to choose the most secure scheme it understands.
    if (offered.includes(scheme) && (scheme !== "bearer" || haveToken)) return scheme[0].toUpperCase() + scheme.slice(1)
  }
  return null // @note Only schemes the client does not know: it cannot log in.
}
// @end

// @step bearer
function challenge(...extra: [string, string][]): string {
  return "Bearer " + [["realm", REALM], ...extra].map(([k, v]) => `${k}="${v}"`).join(", ")
}

function bearerReply(header: string | null, query: string | null, need: string): [number, string | null] {
  let token: string | null = null
  if (header !== null) {
    const sp = header.indexOf(" ")
    token = sp < 0 ? "" : header.slice(sp + 1)
    if ((sp < 0 ? header : header.slice(0, sp)).toLowerCase() !== "bearer") return [401, challenge()] // @note Another scheme: the server says what it accepts, and gives no error code.
    if (query !== null) return [400, challenge(["error", "invalid_request"])] // @note Two ways to send a token in one request is a malformed request (RFC 6750 section 3.1).
  } else if (query !== null) {
    return [400, challenge(["error", "invalid_request"])] // @note RFC 6750 allows access_token in the URL, RFC 9700 says clients must not use it, so this server refuses it. Logs, history and Referer headers would keep it.
  }
  if (token === null) return [401, challenge()] // @note No credentials at all: 401 and the bare challenge. RFC 6750 says to leave out the error code, because nothing failed yet.
  const rec = TOKENS[token]
  if (!rec) return [401, challenge(["error", "invalid_token"])]
  const [scopes, expires] = rec
  if (expires <= NOW) return [401, challenge(["error", "invalid_token"], ["error_description", "The access token expired"])] // @note Expired is invalid_token too, and the client may fetch a new token and try again.
  if (!scopes.split(" ").includes(need)) return [403, challenge(["error", "insufficient_scope"], ["scope", need])] // @note A real token that lacks the scope is 403: a new login would not help. The scope that is needed goes into the challenge.
  return [200, null]
}
// @end

// @step demo
const line = (label: string, text: string | null) => console.log(`${label.padEnd(23)}: ${text}`)
const show = (label: string, [status, www]: [number, string | null]) => line(label, `${status} ${www ?? "OK"}`)

const cs = parseChallenges(OFFER)
line("challenges", cs.map((c) => c[0]).join(", "))
line("basic realm", cs[1][1].realm) // @note The comma and the space are part of the realm, not a separator.
line("basic charset", cs[1][1].charset)
line("no token, client uses", pick(cs, false))
line("with token, client uses", pick(cs, true))
line("only Negotiate offered", pick(parseChallenges("Negotiate"), true) ?? "none")
show("no credentials", bearerReply(null, null, "read"))
show("unknown token", bearerReply("Bearer t-nope", null, "read"))
show("expired token", bearerReply("Bearer t-31d0", null, "read"))
show("token without scope", bearerReply("Bearer t-9c1e", null, "write"))
show("good token", bearerReply("Bearer t-9c1e", null, "read"))
show("token in the URL", bearerReply(null, "t-9c1e", "read"))
show("header and URL", bearerReply("Bearer t-9c1e", "t-9c1e", "read"))
show("Basic sent instead", bearerReply("Basic YWxpY2U6", null, "read"))
// @end
