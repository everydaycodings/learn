// A JSON Web Token signed with HMAC-SHA-256 (HS256), built from primitives, and a verifier that checks everything itself.
// The standard library has no HMAC or base64, so this uses the hmac, sha2 and base64 crates.
// Its JSON reader handles only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashMap;

const KEY: &[u8] = b"demo-hs256-key-not-a-real-secret"; // In production this comes from a secrets manager, never from source code.
const ISSUER: &str = "https://auth.example.test";
const AUDIENCE: &str = "shop-api";
const LEEWAY: i64 = 30; // seconds of clock skew we forgive

// @step encoding
fn b64e(data: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(data) // @note Base64url: 64 safe characters, with - and _ instead of + and /, and no = padding.
}

fn b64d(text: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(text).ok() // @note This engine refuses padding, characters outside the alphabet, a lone last character and leftover bits that are not zero.
}
// @end

// @step sign
fn mac(input: &str) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(KEY).unwrap(); // @note HMAC-SHA-256 with a 32-byte key. RFC 7518 asks for a key at least as long as the hash output.
    m.update(input.as_bytes());
    m
}

fn sign(header: &str, payload: &str) -> String {
    let signing_input = format!("{}.{}", b64e(header.as_bytes()), b64e(payload.as_bytes())); // @note The signature covers these exact characters: both parts as base64url, joined by a dot.
    format!("{}.{}", signing_input, b64e(&mac(&signing_input).finalize().into_bytes()))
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
    let data = b64d(part)?;
    let text = String::from_utf8(data).ok()?; // @note Bytes that are not valid UTF-8 are refused.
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
        if name.contains('\\') || object.insert(name.to_string(), value).is_some() { // @note A repeated name is refused. RFC 7519 allows refusing, or taking the last one, but parsers disagree, so refuse.
            return None;
        }
        match after.strip_prefix(',') {
            Some(next) => rest = next,
            None => return if after == "}" { Some(object) } else { None },
        }
    }
}

fn verify(token: &str, now: i64) -> String {
    // @step shape
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 { // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
        return "rejected: malformed".into();
    }
    let (Some(header), Some(given)) = (read_object(parts[0]), b64d(parts[2])) else {
        return "rejected: malformed".into();
    };
    // @end
    // @step algorithm
    if header.get("alg") != Some(&Value::Text("HS256".into())) { // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
        return "rejected: algorithm".into();
    }
    // @end
    // @step signature
    let signing_input = format!("{}.{}", parts[0], parts[1]); // @note Compute the signature again from the characters that arrived, not from re-encoded JSON.
    if mac(&signing_input).verify_slice(&given).is_err() { // @note Constant time, and it returns an error for a different length instead of panicking.
        return "rejected: bad signature".into();
    }
    // @end
    // @step claims
    let Some(claims) = read_object(parts[1]) else { return "rejected: malformed".into() }; // @note Only now is the payload trusted enough to read.
    let Some(Value::Whole(exp)) = claims.get("exp") else { return "rejected: bad exp".into() }; // @note Missing, text, a fraction or true all fail.
    if now >= exp + LEEWAY { // @note exp is the first second the token is no longer good. The leeway forgives a clock that is a little off.
        return "rejected: expired".into();
    }
    if claims.get("iss") != Some(&Value::Text(ISSUER.into())) {
        return "rejected: wrong issuer".into();
    }
    if claims.get("aud") != Some(&Value::Text(AUDIENCE.into())) { // @note A token made for another service must not work here, even with a real signature.
        return "rejected: wrong audience".into();
    }
    let text = |k: &str| match claims.get(k) { Some(Value::Text(t)) => t.clone(), _ => "?".into() };
    format!("accepted sub={} role={}", text("sub"), text("role"))
    // @end
}

fn payload(role: &str, aud: &str, exp: &str) -> String {
    format!(r#"{{"iss":"https://auth.example.test","sub":"alice","aud":"{}","role":"{}","iat":1700000000{}}}"#, aud, role, exp)
}

fn main() {
    let header = r#"{"alg":"HS256","typ":"JWT"}"#;
    let now = 1700000300;
    let exp = r#","exp":1700000900"#;

    // @step demo
    let token = sign(header, &payload("user", "shop-api", exp));
    let p: Vec<&str> = token.split('.').collect();
    println!("token         : {}", token);

    // RFC 7515 appendix A.1: the published example and its key
    let a1_key = b64d("AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow").unwrap();
    let a1_input = "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ";
    let mut a1 = Hmac::<Sha256>::new_from_slice(&a1_key).unwrap();
    a1.update(a1_input.as_bytes());
    let ok = b64e(&a1.finalize().into_bytes()) == "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // @note The signature in the RFC's own example, made by our code.
    println!("rfc 7515 A.1  : {}", if ok { "ok" } else { "WRONG" });

    println!("genuine       : {}", verify(&token, now));
    println!("edited role   : {}", verify(&format!("{}.{}.{}", p[0], b64e(payload("admin", "shop-api", exp).as_bytes()), p[2]), now)); // @note Someone changed user to admin and kept the old signature.
    println!("alg none      : {}", verify(&format!("{}.{}.", b64e(br#"{"alg":"none","typ":"JWT"}"#), b64e(payload("admin", "shop-api", exp).as_bytes())), now)); // @note A token that claims to need no signature at all.
    println!("expired       : {}", verify(&token, now + 700)); // @note The same genuine token, 700 seconds later: 1000 seconds after it was made, long past its 900.
    println!("other aud     : {}", verify(&sign(header, &payload("user", "admin-api", exp)), now)); // @note Signed with the right key, for a different service.
    println!("exp as text   : {}", verify(&sign(header, &payload("user", "shop-api", r#","exp":"1700000900""#)), now));
    println!("no exp        : {}", verify(&sign(header, &payload("user", "shop-api", "")), now));
    println!("two parts     : {}", verify(&format!("{}.{}", p[0], p[1]), now));
    println!("padding added : {}", verify(&format!("{}=", token), now)); // @note The engine refuses the = at the end.
    // @end
}
