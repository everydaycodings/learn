// The authorization code flow with PKCE, in one process: example.com's authorization server and photo API, alice's browser and the client printshop.example. Then the attacks. Node built-ins only.
import { createHash, timingSafeEqual } from "node:crypto"

const REDIRECT = "https://printshop.example/callback"
const EVIL = "https://printshop.example.evil.example/cb"
const sha256 = (s: string) => createHash("sha256").update(s)
const b64url = (b: number[]) => Buffer.from(b).toString("base64url")
const pct = (s: string) => encodeURIComponent(s)
const query = (p: [string, string][]) => p.map(([k, v]) => `${k}=${pct(v)}`).join("&")
const param = (url: string, key: string) => (url.split("?")[1] ?? "").split("&").find((kv) => kv.startsWith(key + "="))?.slice(key.length + 1) ?? ""

// @step server
type Grant = { redirect: string; challenge: string; scope: string; expires: number; used: boolean; token: string }
const codes = new Map<string, Grant>()
const tokens = new Map<string, { scope: string; expires: number; revoked: boolean }>()
let n = 0
const pretend = (prefix: string) => prefix + sha256(prefix + ++n).digest("hex").slice(0, 16) // @note Pretend-random so every run prints the same. A real server draws codes and tokens from a secure random generator.

function authorize(q: Record<string, string>, now: number) {
  if (q.client_id !== "printshop") return { code: "", error: "unknown client_id", by: "client" }
  if (q.redirect_uri !== REDIRECT) return { code: "", error: "redirect_uri is not registered", by: "redirect" } // @note Exact string match, and alice sees an error page. A server that redirected on a bad redirect_uri would hand the attacker the code.
  if (q.response_type !== "code") return { code: "", error: "unsupported_response_type", by: "response_type" }
  if (!q.code_challenge || q.code_challenge_method !== "S256") return { code: "", error: "invalid_request", by: "pkce" } // @note PKCE is required for every client. A request without a challenge is refused, so it cannot be downgraded.
  if (q.scope !== "photos:read") return { code: "", error: "invalid_scope", by: "scope" }
  const code = pretend("c_")
  codes.set(code, { redirect: q.redirect_uri, challenge: q.code_challenge, scope: q.scope, expires: now + 60, used: false, token: "" }) // @note The code is bound to the redirect URI, the challenge and the scope. It lives 60 seconds (RFC 6749 allows at most 10 minutes).
  return { code, error: "", by: "", location: `${REDIRECT}?code=${code}&state=${q.state}` }
}

function token(f: Record<string, string>, now: number) {
  const no = (error: string, by: string) => ({ access: "", scope: "", error, by })
  const g = codes.get(f.code)
  if (!g) return no("invalid_grant", "code")
  if (g.used) { tokens.get(g.token)!.revoked = true; return no("invalid_grant", "once") } // @note A second use is refused, and the token the first use produced is revoked: someone else may hold it.
  if (now >= g.expires) return no("invalid_grant", "expired")
  if (f.redirect_uri !== g.redirect) return no("invalid_grant", "binding") // @note The token request must repeat the redirect URI of the authorization request.
  const v = f.code_verifier ?? ""
  const want = Buffer.from(g.challenge), got = Buffer.from(b64url(Array.from(sha256(v).digest())))
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(v) || want.length !== got.length || !timingSafeEqual(want, got)) return no("invalid_grant", "pkce") // @note S256: hash the verifier and compare with the challenge stored at the start. Only the client that made the verifier can pass.
  g.used = true // @note Marked used only after every check passed, so a thief's wrong guess does not burn alice's code.
  const access = pretend("t_")
  g.token = access
  tokens.set(access, { scope: g.scope, expires: now + 3600, revoked: false })
  return { access, scope: g.scope, error: "", by: "" }
}

function api(access: string, need: string, now: number) {
  const t = tokens.get(access)
  if (!t || t.revoked || now >= t.expires) return { status: 401, text: "invalid_token", by: "token" }
  if (!t.scope.split(" ").includes(need)) return { status: 403, text: "insufficient_scope", by: "scopes" } // @note The token is the whole permission. The API checks the scope it holds on every call.
  return { status: 200, text: "beach.jpg, dog.jpg, cake.jpg", by: "" }
}
// @end

// @step client
const verifier = b64url([116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]) // @note The RFC 7636 example bytes, so the output can be checked. A real client draws 32 fresh random bytes for every sign-in.
const state = b64url([9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250])
const challenge = b64url(Array.from(sha256(verifier).digest())) // @note BASE64URL(SHA256(verifier)). Only the challenge travels through the browser; the verifier stays in the client.

const request = (over: Record<string, string> = {}): Record<string, string> => ({ response_type: "code", client_id: "printshop", redirect_uri: REDIRECT, scope: "photos:read", state, code_challenge: challenge, code_challenge_method: "S256", ...over })
const url = () => "https://example.com/oauth/authorize?" + query(Object.entries(request()))

function finish(cb: { code: string; state: string }, now: number) {
  if (cb.state !== state) return { access: "", scope: "", error: "refused", by: "state" } // @note The state must come back unchanged. A callback that alice's session did not start is dropped before any code is sent anywhere.
  return token({ grant_type: "authorization_code", code: cb.code, client_id: "printshop", redirect_uri: REDIRECT, code_verifier: verifier }, now)
}
// @end

// @step run
const NOW = 1700000000
const line = (label: string, text: string) => console.log(`${label.padEnd(18)}: ${text}`)
line("authorize url", url())
const a = authorize(request(), NOW)
line("callback", a.location!)
const t = finish({ code: param(a.location!, "code"), state: param(a.location!, "state") }, NOW + 2)
line("access token", `${t.access} (scope ${t.scope})`)
const ok = api(t.access, "photos:read", NOW + 3)
line("GET /photos", `${ok.status} ${ok.text}`)

const fresh = () => authorize(request(), NOW + 10).code
const base = (code: string) => ({ grant_type: "authorization_code", code, client_id: "printshop", redirect_uri: REDIRECT })
let r = token(base(fresh()), NOW + 12) // @note The attacker saw the code in the redirect. He has no verifier.
line("stolen code", `${r.error} (stopped by ${r.by})`)
r = token({ ...base(fresh()), code_verifier: b64url([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]) }, NOW + 12)
line("wrong verifier", `${r.error} (stopped by ${r.by})`)
const bad = authorize(request({ redirect_uri: EVIL }), NOW + 10)
line("evil redirect", `${bad.error}, nobody is redirected (stopped by ${bad.by})`)
r = token({ ...base(fresh()), redirect_uri: EVIL, code_verifier: verifier }, NOW + 12)
line("redirect at token", `${r.error} (stopped by ${r.by})`)
const cb = fresh()
r = finish({ code: cb, state: "" }, NOW + 12)
line("no state", `${r.error} (stopped by ${r.by})`)
r = finish({ code: cb, state: "AAAA" }, NOW + 12)
line("wrong state", `${r.error} (stopped by ${r.by})`)
const again = fresh()
const first = finish({ code: again, state }, NOW + 12)
r = finish({ code: again, state }, NOW + 13)
line("code twice", `${r.error} (stopped by ${r.by}), first token now ${api(first.access, "photos:read", NOW + 14).status}`)
const w = api(t.access, "photos:write", NOW + 15)
line("write scope", `${w.status} ${w.text} (stopped by ${w.by})`)
const q = request(); delete q.code_challenge; delete q.code_challenge_method
const np = authorize(q, NOW + 10)
line("no challenge", `${np.error} (stopped by ${np.by})`)
// @end
