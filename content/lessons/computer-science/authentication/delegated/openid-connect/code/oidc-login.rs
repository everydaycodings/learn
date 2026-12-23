// A whole sign-in in one process: a provider with discovery, signing keys and key rotation, and a relying party that checks everything.
// Then four attacks, printed failing. Both sides share one process so every step can be printed; a real provider is another server reached over https.
// ES256 from the p256 crate (the standard library has no elliptic curves). Its JSON reader handles only a flat object of text and whole numbers, with no spaces.
// The keys are test keys: anyone can read the private ones here.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use p256::ecdsa::{signature::{Signer, Verifier}, Signature, SigningKey, VerifyingKey};
use std::collections::HashMap;

const CLIENT: &str = "printshop-web"; // printshop's client_id at example.com
const NOW: i64 = 1700000100;
const LEEWAY: i64 = 30; // seconds of clock difference we forgive

// Private test keys: kid, d (the secret number, hex), x and y (the public point, base64url).
const KEYS: [(&str, &str, &str, &str); 3] = [
    ("k1", "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"), // RFC 6979 appendix A.2.5
    ("k2", "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"),
    ("o1", "3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b", "1OlbxUJdwIsKjMUzuISEtK6LRzlLXav7lS3dDHC2TE0", "8HXnrvZEL_Ff3nh6AdrgziPvysOIqwYVrwi2ixkAelo"),
];
const NONCES: [&str; 7] = ["n-0S6_WzA2Mjf3kQp9XvTg", "n-Bq7LxT0dYv4Hs1mUe8Kc", "n-Zk3Wm9PaR2tN6yJf5DhQ", "n-Hs5Lc8VxB1gT4uQe7Nyr", "n-Pw2Jd6RmK9aY3zFt0XbEg", "n-Ue4Gt7CnA8oL1vSq5IkMw", "n-Rd9Fh2XjB6pV0cYa3TnLs"]; // real ones are random, at least 128 bits

fn key(kid: &str) -> (&'static str, &'static str, &'static str) {
    let k = KEYS.iter().find(|k| k.0 == kid).unwrap();
    (k.1, k.2, k.3)
}
fn b64e(data: &[u8]) -> String { URL_SAFE_NO_PAD.encode(data) }
fn b64d(text: &str) -> Option<Vec<u8>> { URL_SAFE_NO_PAD.decode(text).ok() }
fn unhex(h: &str) -> Vec<u8> { (0..h.len()).step_by(2).map(|i| u8::from_str_radix(&h[i..i + 2], 16).unwrap()).collect() }

// @step provider
struct Provider { issuer: &'static str, active: &'static str, published: Vec<&'static str> } // the key it signs with now, and the key ids at its jwks_uri

impl Provider {
    fn discovery(&self) -> String { // @note The document at /.well-known/openid-configuration. Real ones list many more fields.
        let i = self.issuer;
        format!(r#"{{"issuer":"{i}","authorization_endpoint":"{i}/authorize","token_endpoint":"{i}/token","jwks_uri":"{i}/jwks.json"}}"#)
    }

    fn rotate(&mut self, kid: &'static str) { // @note Rotation: publish the new key next to the old one, then start signing with it. The old key stays up until old tokens have expired.
        self.published.push(kid);
        self.active = kid;
    }

    fn id_token(&self, aud: &str, sub: &str, email: &str, nonce: &str) -> String { // @note What the provider does after alice proves who she is: it signs a token for the app that asked, with the nonce the app sent.
        let header = format!(r#"{{"alg":"ES256","kid":"{}","typ":"JWT"}}"#, self.active);
        let payload = format!(r#"{{"iss":"{}","sub":"{}","aud":"{}","exp":1700000600,"iat":1700000000,"auth_time":1699999950,"nonce":"{}","email":"{}"}}"#, self.issuer, sub, aud, nonce, email);
        let input = format!("{}.{}", b64e(header.as_bytes()), b64e(payload.as_bytes()));
        let sig: Signature = SigningKey::from_slice(&unhex(key(self.active).0)).unwrap().sign(input.as_bytes());
        format!("{}.{}", input, b64e(&sig.to_bytes()))
    }
}
// @end

fn signature_ok(input: &str, sig: &[u8], x: &str, y: &str) -> bool {
    let (Some(xb), Some(yb)) = (b64d(x), b64d(y)) else { return false };
    if xb.len() != 32 || yb.len() != 32 {
        return false;
    }
    let point = [&[4u8][..], &xb, &yb].concat();
    let (Ok(k), Ok(sig)) = (VerifyingKey::from_sec1_bytes(&point), Signature::from_slice(sig)) else { return false };
    k.verify(input.as_bytes(), &sig).is_ok()
}

#[derive(Clone, Debug, PartialEq)]
enum Value { Text(String), Whole(i64), Other }

// A flat JSON object: {"name":"text" or whole number, ...}. No nesting, no escapes, no repeated names, nothing after the }.
fn read_text(text: &str) -> Option<HashMap<String, Value>> {
    let mut rest = text.strip_prefix('{')?;
    let mut object = HashMap::new();
    loop {
        let (name, after) = rest.strip_prefix('"')?.split_once('"')?;
        let after = after.strip_prefix(':')?;
        let (value, after) = if let Some(quoted) = after.strip_prefix('"') {
            let (t, a) = quoted.split_once('"')?;
            (Value::Text(t.to_string()), a)
        } else {
            let end = after.find([',', '}'])?;
            let word = &after[..end];
            let digits = !word.is_empty() && word.len() < 16 && word.bytes().all(|b| b.is_ascii_digit());
            (if digits { Value::Whole(word.parse().ok()?) } else { Value::Other }, &after[end..])
        };
        if name.contains('\\') || object.insert(name.to_string(), value).is_some() {
            return None;
        }
        match after.strip_prefix(',') {
            Some(next) => rest = next,
            None => return if after == "}" { Some(object) } else { None },
        }
    }
}
fn read_object(part: &str) -> Option<HashMap<String, Value>> { read_text(&String::from_utf8(b64d(part)?).ok()?) }

fn text(o: &HashMap<String, Value>, k: &str) -> String { match o.get(k) { Some(Value::Text(t)) => t.clone(), _ => String::new() } }

// The checks of the previous listing, in the same order. Returns the claims, or the reason for refusing.
fn validate(token: &str, jwks: &[&'static str], issuer: &str, nonce: &str) -> Result<HashMap<String, Value>, &'static str> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return Err("malformed");
    }
    let (Some(header), Some(claims), Some(sig)) = (read_object(parts[0]), read_object(parts[1]), b64d(parts[2])) else { return Err("malformed") };
    if header.get("alg") != Some(&Value::Text("ES256".into())) {
        return Err("algorithm");
    }
    let Some(kid) = jwks.iter().find(|k| header.get("kid") == Some(&Value::Text((**k).into()))) else { return Err("unknown key") };
    let (_, x, y) = key(kid);
    if !signature_ok(&format!("{}.{}", parts[0], parts[1]), &sig, x, y) {
        return Err("bad signature");
    }
    if claims.get("iss") != Some(&Value::Text(issuer.into())) {
        return Err("wrong issuer");
    }
    if claims.get("aud") != Some(&Value::Text(CLIENT.into())) || claims.get("azp").is_some_and(|a| a != &Value::Text(CLIENT.into())) {
        return Err("wrong audience");
    }
    let Some(Value::Whole(exp)) = claims.get("exp") else { return Err("expired") };
    if NOW >= exp + LEEWAY {
        return Err("expired");
    }
    if claims.get("nonce") != Some(&Value::Text(nonce.into())) {
        return Err("nonce mismatch");
    }
    Ok(claims)
}

// ---- The relying party: printshop ----
struct Account { id: usize, iss: String, sub: String, email: String }
#[derive(Default)]
struct Rp {
    accounts: Vec<Account>,
    sessions: Vec<(String, &'static str)>, // (state, nonce): one entry per sign-in in progress, kept on the server
    cache: HashMap<&'static str, Vec<&'static str>>, // each provider's key ids, fetched once
    started: usize,
}

impl Rp {
    // @step relying-party
    fn begin(&mut self) -> (String, &'static str) { // @note Alice clicks "Sign in with example.com". Printshop picks a state and a nonce, stores them in her session, and sends her to the provider with both.
        self.started += 1;
        let s = (format!("st-{}", self.started), NONCES[self.started - 1]);
        self.sessions.push(s.clone());
        s
    }

    fn callback(&mut self, p: &Provider, state: &str, token: &str, by_email: bool) -> String {
        let Some(at) = self.sessions.iter().position(|s| s.0 == state) else { return "rejected: unknown state".into() }; // @note The state must be one this server issued, and it works once. A second use of the same callback finds nothing.
        let nonce = self.sessions.remove(at).1;
        let mut result = validate(token, &self.cache[p.issuer], p.issuer, nonce);
        let mut note = String::new();
        if result.as_ref().err() == Some(&"unknown key") { // @note A key id we have never seen. The provider may have rotated, so fetch its key set again, once, and try again. Never loop.
            self.cache.insert(p.issuer, p.published.clone());
            note = format!("rejected: unknown key, refetched {}, ", p.published.join(" "));
            result = validate(token, &self.cache[p.issuer], p.issuer, nonce);
        }
        let claims = match result {
            Ok(c) => c,
            Err(why) => return format!("{}rejected: {}", note, why),
        };
        let (iss, sub, email) = (text(&claims, "iss"), text(&claims, "sub"), text(&claims, "email"));
        let found = self.accounts.iter().position(|a| if by_email { a.email == email } else { a.iss == iss && a.sub == sub }); // @note Who is this? "iss + sub" is the provider and its id for the person. An email is only text the provider put in the token.
        let at = found.unwrap_or_else(|| {
            self.accounts.push(Account { id: self.accounts.len() + 1, iss, sub: sub.clone(), email });
            self.accounts.len() - 1
        });
        format!("{}accepted sub={}, account {}", note, sub, self.accounts[at].id)
    }
    // @end
}

fn show(label: &str, text: &str) { println!("{:<15}: {}", label, text); }

fn main() {
    let mut example = Provider { issuer: "https://accounts.example.com", active: "k1", published: vec!["k1"] };
    let other = Provider { issuer: "https://login.other.example", active: "o1", published: vec!["o1"] }; // a second provider the app also trusts
    let mut rp = Rp::default();

    // Discovery: ask the address, check that the document names the same issuer, then fetch the keys it points to.
    let doc = read_text(&example.discovery()).unwrap();
    show("discovery", &format!("issuer {}, jwks_uri {}", if text(&doc, "issuer") == example.issuer { "matches" } else { "DIFFERS" }, text(&doc, "jwks_uri")));
    rp.cache.insert(example.issuer, example.published.clone());
    rp.cache.insert(other.issuer, other.published.clone());
    show("jwks cache", &rp.cache[example.issuer].join(" "));

    let a = rp.begin();
    let first = example.id_token(CLIENT, "248289761001", "alice@example.com", a.1);
    show("login 1", &rp.callback(&example, &a.0, &first, false));
    show("callback twice", &rp.callback(&example, &a.0, &first, false)); // @note The same callback sent again.

    example.rotate("k2");
    show("rotated", &format!("example.com signs with {} and publishes {}", example.active, example.published.join(" ")));
    let a = rp.begin();
    let t = example.id_token(CLIENT, "248289761001", "alice@example.com", a.1);
    show("login 2", &rp.callback(&example, &a.0, &t, false));

    let a = rp.begin();
    let t = example.id_token("photoprint-app", "248289761001", "alice@example.com", a.1);
    show("other app", &rp.callback(&example, &a.0, &t, false)); // @note A real token from example.com, made for a different app.
    let a = rp.begin();
    show("replayed token", &rp.callback(&example, &a.0, &first, false)); // @note Login 1's genuine token, sent into a new sign-in. Its nonce is the old one.
    let a = rp.begin();
    let p: Vec<&str> = first.split('.').collect();
    let header = String::from_utf8(b64d(p[0]).unwrap()).unwrap().replace("ES256", "none");
    show("unsigned token", &rp.callback(&example, &a.0, &format!("{}.{}.", b64e(header.as_bytes()), p[1]), false)); // @note The same token with alg changed to none and the signature removed.

    // The account trap. Mallory has an account at the other provider, which lets him write any email he likes.
    let a = rp.begin();
    let m = other.id_token(CLIENT, "m-77", "alice@example.com", a.1);
    show("by email", &(rp.callback(&other, &a.0, &m, true) + " (account 1 is alice's)")); // @note The token is genuine and valid. Matching on the email hands Mallory alice's account.
    let a = rp.begin();
    let m = other.id_token(CLIENT, "m-77", "alice@example.com", a.1);
    show("by iss + sub", &rp.callback(&other, &a.0, &m, false)); // @note The pair (other provider, m-77) is not alice's pair. Mallory gets a new, empty account.
}
