// An API that accepts Alice's bearer token: read the header, check the signature, then the expiry and the audience.
// The standard library has no HMAC or base64, so this uses the hmac, sha2 and base64 crates.
// Its JSON reader handles only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashMap;

const KEY: &[u8] = b"example-api-signing-key-0123456789"; // In production this comes from a secrets manager, never from source code.
const AUD: &str = "api.example.com"; // this API's own name
const NOW: i64 = 1700000000; // a fixed clock, passed in, so the output never changes

fn b64(data: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(data) // @note Base64url: 64 safe characters, with - and _ instead of + and /, and no = padding.
}

fn mac(text: &str) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(KEY).unwrap();
    m.update(text.as_bytes());
    m
}

// @step header
fn bearer_of(header: Option<&str>) -> Option<&str> {
    let h = header?;
    let (scheme, rest) = h.split_at_checked(6)?;
    if !scheme.eq_ignore_ascii_case("Bearer") { // @note RFC 6750: the word Bearer, one or more spaces, then token characters. The scheme name is not case sensitive.
        return None;
    }
    let token = rest.trim_start_matches(' ');
    let body = token.trim_end_matches('=');
    let ok = rest.len() > token.len() && !body.is_empty() && body.bytes().all(|b| b.is_ascii_alphanumeric() || b"-._~+/".contains(&b));
    if ok { Some(token) } else { None } // @note No match means no usable token, so the caller answers 401 and asks for credentials.
}
// @end

// @step sign
fn sign(header: &str, payload: &str) -> String {
    let text = format!("{}.{}", b64(header.as_bytes()), b64(payload.as_bytes())); // @note The signature covers these exact characters.
    format!("{}.{}", text, b64(&mac(&text).finalize().into_bytes()))
}

fn issue(aud: &str, exp: &str) -> String {
    let claims = format!(r#"{{"iss":"https://auth.example.com","sub":"alice","aud":"{}","scope":"read","iat":{}{}}}"#, aud, NOW, exp);
    sign(r#"{"alg":"HS256","typ":"JWT"}"#, &claims)
}
// @end

#[derive(Clone, Debug, PartialEq)]
enum Value {
    Text(String),
    Whole(i64),
    Other,
}

// A flat JSON object: {"name":"text" or whole number, ...}. No nesting, no escapes, no repeated names, nothing after the }.
fn read_object(part: &str) -> Option<HashMap<String, Value>> {
    let data = URL_SAFE_NO_PAD.decode(part).ok()?; // @note Strict: padding, stray characters and leftover bits are refused.
    let text = String::from_utf8(data).ok()?;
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

// @step verify
fn verify(token: &str, now: i64) -> String {
    if token.is_empty() {
        return "empty token".into(); // @note An empty string is still a string. Say no before parsing anything.
    }
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return "malformed".into();
    }
    let Some(header) = read_object(parts[0]) else { return "malformed".into() };
    if header.get("alg") != Some(&Value::Text("HS256".into())) { // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
        return "algorithm".into();
    }
    let Ok(given) = URL_SAFE_NO_PAD.decode(parts[2]) else { return "bad signature".into() };
    if mac(&format!("{}.{}", parts[0], parts[1])).verify_slice(&given).is_err() { // @note Constant time, and it returns an error for a different length instead of panicking.
        return "bad signature".into();
    }
    let Some(claims) = read_object(parts[1]) else { return "malformed".into() }; // @note Only now is the payload trusted enough to read.
    let Some(Value::Whole(exp)) = claims.get("exp") else { return "bad exp".into() }; // @note Missing, text, a fraction or true all fail.
    if now >= *exp { // @note exp is the first second the token no longer works.
        return "expired".into();
    }
    if claims.get("aud") != Some(&Value::Text(AUD.into())) { // @note A token made for another service must not work here, even with a real signature.
        return "wrong audience".into();
    }
    let text = |k: &str| match claims.get(k) { Some(Value::Text(t)) => t.clone(), _ => "?".into() };
    format!("ok sub={} scope={}", text("sub"), text("scope"))
}

fn respond(token: &str, now: i64) -> String {
    let r = verify(token, now);
    match r.strip_prefix("ok ") {
        Some(rest) => format!("200 {}", rest),
        None => format!("401 invalid_token (logged: {})", r), // @note The client is told only invalid_token. The reason goes to the server log, so an attacker learns nothing about which check failed.
    }
}

fn handle(header: Option<&str>, now: i64) -> String {
    match bearer_of(header) {
        Some(token) => respond(token, now),
        None => "401 no credentials".into(),
    }
}
// @end

// @step demo
fn show(label: &str, value: String) {
    println!("{:<22}: {}", label, value);
}

fn main() {
    let exp = |n: i64| format!(r#","exp":{}"#, NOW + n);
    let token = issue(AUD, &exp(900));
    let p: Vec<&str> = token.split('.').collect();
    show("token length", token.len().to_string());
    show("genuine", handle(Some(&format!("Bearer {}", token)), NOW));
    show("lower-case scheme", handle(Some(&format!("bearer {}", token)), NOW));
    show("no header", handle(None, NOW));
    show("wrong scheme", handle(Some("Basic YWxpY2U6cGFzcw=="), NOW));
    show("empty token", respond("", NOW));
    let admin = b64(format!(r#"{{"iss":"https://auth.example.com","sub":"alice","aud":"{}","scope":"admin","iat":{},"exp":{}}}"#, AUD, NOW, NOW + 900).as_bytes());
    show("scope edited", handle(Some(&format!("Bearer {}.{}.{}", p[0], admin, p[2])), NOW)); // @note Someone changed read to admin and kept the old signature.
    show("alg none", handle(Some(&format!("Bearer {}.{}.", b64(br#"{"alg":"none","typ":"JWT"}"#), admin)), NOW)); // @note A token that claims to need no signature at all.
    show("899 seconds later", handle(Some(&format!("Bearer {}", token)), NOW + 899));
    show("900 seconds later", handle(Some(&format!("Bearer {}", token)), NOW + 900)); // @note One second more and the same genuine token is refused.
    show("other audience", handle(Some(&format!("Bearer {}", issue("billing.example.com", &exp(900)))), NOW)); // @note Signed with the right key, for a different service.
    show("exp as text", handle(Some(&format!("Bearer {}", issue(AUD, &format!(r#","exp":"{}""#, NOW + 900)))), NOW));
}
// @end
