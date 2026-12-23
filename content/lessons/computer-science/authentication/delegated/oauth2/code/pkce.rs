// PKCE (RFC 7636) in small pieces: make a verifier and its challenge, build the authorization URL, and a server that issues a code once and checks the verifier.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use sha2::{Digest, Sha256};
use std::collections::HashMap;

// @step verifier
fn b64url(b: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(b) // @note Base64url: the usual base64 with "-" for "+", "_" for "/" and no "=" padding at the end.
}

fn challenge_of(verifier: &str) -> String {
    b64url(&Sha256::digest(verifier.as_bytes())) // @note BASE64URL(SHA256(verifier)), method S256. The text is hashed as ASCII, not as the bytes it was made from.
}

const VERIFIER_BYTES: [u8; 32] = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121];
// @end

// @step url
fn pct(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b)); // @note Every other byte becomes %XX, so the ":" and "/" inside redirect_uri cannot be mistaken for the URL's own.
        }
    }
    out
}

fn authorize_url(p: &[(&str, &str)]) -> String {
    let parts: Vec<String> = p.iter().map(|(k, v)| format!("{}={}", k, pct(v))).collect();
    format!("https://example.com/oauth/authorize?{}", parts.join("&"))
}
// @end

// @step server
struct Grant {
    client: String,
    redirect: String,
    challenge: String,
    used: bool,
}

struct Server {
    grants: HashMap<String, Grant>,
    counter: u32,
}

fn same(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    let mut diff = (a.len() ^ b.len()) as u8;
    for i in 0..a.len().min(b.len()) {
        diff |= a[i] ^ b[i]; // @note No early exit, so the time does not say where the first difference is.
    }
    diff == 0
}

fn verifier_ok(v: &str) -> bool {
    (43..=128).contains(&v.len()) && v.bytes().all(|b| b.is_ascii_alphanumeric() || b"-._~".contains(&b))
}

impl Server {
    fn issue_code(&mut self, client: &str, redirect: &str, challenge: &str) -> String {
        self.counter += 1;
        let code = format!("c_{}", self.counter); // @note Pretend-random. A real code is unguessable and short-lived.
        self.grants.insert(code.clone(), Grant { client: client.into(), redirect: redirect.into(), challenge: challenge.into(), used: false }); // @note Bound to the client, the redirect URI and the challenge.
        code
    }

    fn redeem(&mut self, code: &str, client: &str, redirect: &str, verifier: &str) -> &'static str {
        let Some(g) = self.grants.get_mut(code) else { return "invalid_grant" };
        if g.used {
            return "invalid_grant"; // @note Unknown, or already used: the same answer, so it tells a guesser nothing.
        }
        if client != g.client || redirect != g.redirect {
            return "invalid_grant";
        }
        if !verifier_ok(verifier) || !same(&challenge_of(verifier), &g.challenge) {
            return "invalid_grant"; // @note Length and alphabet first, then a comparison that does not stop at the first difference.
        }
        g.used = true; // @note Only after everything passed.
        "ok"
    }
}
// @end

// @step run
fn main() {
    let verifier = b64url(&VERIFIER_BYTES); // @note 32 bytes make 43 characters, the shortest verifier RFC 7636 allows.
    let challenge = challenge_of(&verifier);
    const REDIRECT: &str = "https://printshop.example/callback";
    println!("verifier          : {}", verifier);
    println!("challenge         : {}", challenge);
    println!("matches RFC 7636  : {}", if challenge == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" { "yes" } else { "no" });
    println!(
        "authorize url     : {}",
        authorize_url(&[
            ("response_type", "code"),
            ("client_id", "printshop"),
            ("redirect_uri", REDIRECT),
            ("scope", "photos:read photos:write"),
            ("state", "af0ifjsldkj"),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
        ])
    );
    let mut s = Server { grants: HashMap::new(), counter: 0 };
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("right verifier    : {}", s.redeem(&c, "printshop", REDIRECT, &verifier));
    let used = s.issue_code("printshop", REDIRECT, &challenge);
    s.redeem(&used, "printshop", REDIRECT, &verifier);
    println!("same code again   : {}", s.redeem(&used, "printshop", REDIRECT, &verifier));
    let flipped: Vec<u8> = VERIFIER_BYTES.iter().map(|x| x ^ 1).collect();
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("wrong verifier    : {}", s.redeem(&c, "printshop", REDIRECT, &b64url(&flipped)));
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("no verifier       : {}", s.redeem(&c, "printshop", REDIRECT, ""));
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("too short         : {}", s.redeem(&c, "printshop", REDIRECT, &verifier[1..]));
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("other redirect    : {}", s.redeem(&c, "printshop", "https://printshop.example.evil.example/cb", &verifier));
    let c = s.issue_code("printshop", REDIRECT, &challenge);
    println!("other client      : {}", s.redeem(&c, "photobook", REDIRECT, &verifier));
    let c = s.issue_code("printshop", REDIRECT, &verifier);
    println!("plain method      : {}", s.redeem(&c, "printshop", REDIRECT, &verifier));
}
// @end
