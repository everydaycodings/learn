// The authorization code flow with PKCE, in one process: example.com's authorization server and photo API, alice's browser and the client printshop.example. Then the attacks.
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const REDIRECT: &str = "https://printshop.example/callback";
const EVIL: &str = "https://printshop.example.evil.example/cb";

fn sha256(s: &str) -> Vec<u8> {
    Sha256::digest(s.as_bytes()).to_vec()
}

fn b64url(b: &[u8]) -> String {
    const A: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    for chunk in b.chunks(3) {
        let n = (chunk[0] as u32) << 16 | (*chunk.get(1).unwrap_or(&0) as u32) << 8 | *chunk.get(2).unwrap_or(&0) as u32;
        for i in 0..chunk.len() + 1 {
            out.push(A[(n >> (18 - 6 * i) & 63) as usize] as char); // chunk of 1, 2 or 3 bytes gives 2, 3 or 4 characters, and no "=" after
        }
    }
    out
}

fn pct(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

fn query(p: &[(&str, &str)]) -> String {
    p.iter().map(|(k, v)| format!("{}={}", k, pct(v))).collect::<Vec<_>>().join("&")
}

fn param(url: &str, key: &str) -> String {
    let q = url.split_once('?').map(|x| x.1).unwrap_or("");
    q.split('&').find_map(|kv| kv.strip_prefix(&format!("{}=", key))).unwrap_or("").to_string()
}

fn same(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    let mut diff = (a.len() ^ b.len()) as u8;
    for i in 0..a.len().min(b.len()) {
        diff |= a[i] ^ b[i];
    }
    diff == 0
}

type Q = HashMap<&'static str, String>;

#[derive(Default)]
struct Res {
    code: String,
    location: String,
    access: String,
    scope: String,
    error: String,
    by: String,
}

fn no(error: &str, by: &str) -> Res {
    Res { error: error.into(), by: by.into(), ..Default::default() }
}

// @step server
struct Grant {
    redirect: String,
    challenge: String,
    scope: String,
    token: String,
    expires: i64,
    used: bool,
}

struct Tok {
    scope: String,
    expires: i64,
    revoked: bool,
}

#[derive(Default)]
struct Server {
    codes: HashMap<String, Grant>,
    tokens: HashMap<String, Tok>,
    n: u32,
}

impl Server {
    fn pretend(&mut self, prefix: &str) -> String {
        self.n += 1;
        let h = sha256(&format!("{}{}", prefix, self.n)); // @note Pretend-random so every run prints the same. A real server draws codes and tokens from a secure random generator.
        format!("{}{}", prefix, h.iter().take(8).map(|b| format!("{:02x}", b)).collect::<String>())
    }

    fn authorize(&mut self, q: &Q, now: i64) -> Res {
        let get = |k: &str| q.get(k).cloned().unwrap_or_default();
        if get("client_id") != "printshop" {
            return no("unknown client_id", "client");
        }
        if get("redirect_uri") != REDIRECT {
            return no("redirect_uri is not registered", "redirect"); // @note Exact string match, and alice sees an error page. A server that redirected on a bad redirect_uri would hand the attacker the code.
        }
        if get("response_type") != "code" {
            return no("unsupported_response_type", "response_type");
        }
        if get("code_challenge").is_empty() || get("code_challenge_method") != "S256" {
            return no("invalid_request", "pkce"); // @note PKCE is required for every client. A request without a challenge is refused, so it cannot be downgraded.
        }
        if get("scope") != "photos:read" {
            return no("invalid_scope", "scope");
        }
        let code = self.pretend("c_");
        self.codes.insert(code.clone(), Grant { redirect: get("redirect_uri"), challenge: get("code_challenge"), scope: get("scope"), token: String::new(), expires: now + 60, used: false }); // @note The code is bound to the redirect URI, the challenge and the scope. It lives 60 seconds (RFC 6749 allows at most 10 minutes).
        Res { location: format!("{}?code={}&state={}", REDIRECT, code, get("state")), code, ..Default::default() }
    }

    fn token(&mut self, f: &Q, now: i64) -> Res {
        let get = |k: &str| f.get(k).cloned().unwrap_or_default();
        let Some(g) = self.codes.get_mut(&get("code")) else { return no("invalid_grant", "code") };
        if g.used {
            if let Some(t) = self.tokens.get_mut(&g.token) {
                t.revoked = true; // @note A second use is refused, and the token the first use produced is revoked: someone else may hold it.
            }
            return no("invalid_grant", "once");
        }
        if now >= g.expires {
            return no("invalid_grant", "expired");
        }
        if get("redirect_uri") != g.redirect {
            return no("invalid_grant", "binding"); // @note The token request must repeat the redirect URI of the authorization request.
        }
        let v = get("code_verifier");
        let shape = (43..=128).contains(&v.len()) && v.bytes().all(|b| b.is_ascii_alphanumeric() || b"-._~".contains(&b));
        if !shape || !same(&b64url(&sha256(&v)), &g.challenge) {
            return no("invalid_grant", "pkce"); // @note S256: hash the verifier and compare with the challenge stored at the start. Only the client that made the verifier can pass.
        }
        g.used = true; // @note Marked used only after every check passed, so a thief's wrong guess does not burn alice's code.
        let (scope, access) = (g.scope.clone(), self.pretend("t_"));
        self.codes.get_mut(&get("code")).unwrap().token = access.clone();
        self.tokens.insert(access.clone(), Tok { scope: scope.clone(), expires: now + 3600, revoked: false });
        Res { access, scope, ..Default::default() }
    }

    fn api(&self, access: &str, need: &str, now: i64) -> (u32, &'static str, &'static str) {
        let Some(t) = self.tokens.get(access) else { return (401, "invalid_token", "token") };
        if t.revoked || now >= t.expires {
            return (401, "invalid_token", "token");
        }
        if !t.scope.split(' ').any(|s| s == need) {
            return (403, "insufficient_scope", "scopes"); // @note The token is the whole permission. The API checks the scope it holds on every call.
        }
        (200, "beach.jpg, dog.jpg, cake.jpg", "")
    }
}
// @end

// @step client
struct Client {
    verifier: String,
    state: String,
}

impl Client {
    fn request(&self, redirect: &str, challenge: bool) -> Q {
        let mut q: Q = HashMap::new();
        for (k, v) in [("response_type", "code"), ("client_id", "printshop"), ("redirect_uri", redirect), ("scope", "photos:read")] {
            q.insert(k, v.into());
        }
        q.insert("state", self.state.clone());
        if challenge {
            q.insert("code_challenge", b64url(&sha256(&self.verifier))); // @note BASE64URL(SHA256(verifier)). Only the challenge travels through the browser; the verifier stays in the client.
            q.insert("code_challenge_method", "S256".into());
        }
        q
    }

    fn url(&self) -> String {
        let q = self.request(REDIRECT, true);
        let order = ["response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method"];
        let p: Vec<(&str, &str)> = order.iter().map(|k| (*k, q[k].as_str())).collect();
        format!("https://example.com/oauth/authorize?{}", query(&p))
    }

    fn finish(&self, s: &mut Server, code: &str, cb_state: &str, now: i64) -> Res {
        if cb_state != self.state {
            return no("refused", "state"); // @note The state must come back unchanged. A callback that alice's session did not start is dropped before any code is sent anywhere.
        }
        let f: Q = HashMap::from([("grant_type", "authorization_code".into()), ("code", code.into()), ("client_id", "printshop".into()), ("redirect_uri", REDIRECT.into()), ("code_verifier", self.verifier.clone())]);
        s.token(&f, now)
    }
}
// @end

// @step run
fn main() {
    const NOW: i64 = 1_700_000_000;
    let line = |label: &str, text: String| println!("{:<18}: {}", label, text);
    let verifier = b64url(&[116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]); // @note The RFC 7636 example bytes, so the output can be checked. A real client draws 32 fresh random bytes for every sign-in.
    let state = b64url(&[9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250]);
    let c = Client { verifier: verifier.clone(), state: state.clone() };
    let mut s = Server::default();
    line("authorize url", c.url());
    let a = s.authorize(&c.request(REDIRECT, true), NOW);
    line("callback", a.location.clone());
    let t = c.finish(&mut s, &param(&a.location, "code"), &param(&a.location, "state"), NOW + 2);
    line("access token", format!("{} (scope {})", t.access, t.scope));
    let ok = s.api(&t.access, "photos:read", NOW + 3);
    line("GET /photos", format!("{} {}", ok.0, ok.1));

    let fresh = |s: &mut Server| s.authorize(&c.request(REDIRECT, true), NOW + 10).code;
    let base = |code: String| -> Q { HashMap::from([("grant_type", "authorization_code".into()), ("code", code), ("client_id", "printshop".into()), ("redirect_uri", REDIRECT.into())]) };
    let show = |label: &str, r: Res| line(label, format!("{} (stopped by {})", r.error, r.by));
    let code = fresh(&mut s);
    show("stolen code", s.token(&base(code), NOW + 12)); // @note The attacker saw the code in the redirect. He has no verifier.
    let mut f = base(fresh(&mut s));
    f.insert("code_verifier", b64url(&(1..=32).collect::<Vec<u8>>()));
    show("wrong verifier", s.token(&f, NOW + 12));
    let bad = s.authorize(&c.request(EVIL, true), NOW + 10);
    line("evil redirect", format!("{}, nobody is redirected (stopped by {})", bad.error, bad.by));
    let mut f = base(fresh(&mut s));
    f.insert("redirect_uri", EVIL.into());
    f.insert("code_verifier", verifier.clone());
    show("redirect at token", s.token(&f, NOW + 12));
    let cb = fresh(&mut s);
    show("no state", c.finish(&mut s, &cb, "", NOW + 12));
    show("wrong state", c.finish(&mut s, &cb, "AAAA", NOW + 12));
    let again = fresh(&mut s);
    let first = c.finish(&mut s, &again, &state, NOW + 12);
    let r = c.finish(&mut s, &again, &state, NOW + 13);
    line("code twice", format!("{} (stopped by {}), first token now {}", r.error, r.by, s.api(&first.access, "photos:read", NOW + 14).0));
    let w = s.api(&t.access, "photos:write", NOW + 15);
    line("write scope", format!("{} {} (stopped by {})", w.0, w.1, w.2));
    let np = s.authorize(&c.request(REDIRECT, false), NOW + 10);
    line("no challenge", format!("{} (stopped by {})", np.error, np.by));
}
// @end
