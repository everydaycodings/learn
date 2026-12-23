// An ID token checked the way OpenID Connect Core 1.0 section 3.1.3.7 asks, with ES256 from the p256 crate (the standard library has no elliptic curves).
// Its JSON reader handles only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
// The keys are test keys: anyone can read the private ones here. A real provider keeps its private key in a vault and publishes only the public half.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use p256::ecdsa::{signature::{Signer, Verifier}, Signature, SigningKey, VerifyingKey};
use std::collections::HashMap;

const ISSUER: &str = "https://accounts.example.com";
const CLIENT: &str = "printshop-web"; // printshop's client_id at example.com
const NONCE: &str = "n-0S6_WzA2Mjf3kQp9XvTg"; // stored in alice's session before she was sent away
const NOW: i64 = 1700000100;
const LEEWAY: i64 = 30; // seconds of clock difference we forgive

struct Key { kid: &'static str, d: &'static str, x: &'static str, y: &'static str } // d is the secret number (hex); x and y are the public point (base64url)
const K1: Key = Key { kid: "k1", d: "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", x: "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", y: "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk" }; // RFC 6979 appendix A.2.5
const K2: Key = Key { kid: "k2", d: "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", x: "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", y: "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I" };
const MALLORY: Key = Key { kid: "k1", d: "1f2e3d4c5b6a79880716253443526170899a8b7c6d5e4f30211203948576a5b4", x: "1H5l7--Kx6K-RY4hMBk7Mr60WHV-IDd67XmU5XT71nQ", y: "prNsOg7tShxXgBz4Ahfgni1mJnX50AEfPUHwkni5DW0" }; // writes k1, is not
// What example.com publishes at its jwks_uri: public keys only, each with a key id.
const JWKS: [&Key; 1] = [&K1];

// @step encoding
fn b64e(data: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(data) // @note Base64url without padding, as JWS requires.
}

fn b64d(text: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(text).ok() // @note This engine refuses padding, characters outside the alphabet, a lone last character and leftover bits that are not zero.
}
// @end

fn unhex(h: &str) -> Vec<u8> {
    (0..h.len()).step_by(2).map(|i| u8::from_str_radix(&h[i..i + 2], 16).unwrap()).collect()
}

// @step sign
fn sign(payload: &str, key: &Key, header: Option<&str>) -> String {
    let header = header.map(String::from).unwrap_or_else(|| format!(r#"{{"alg":"ES256","kid":"{}","typ":"JWT"}}"#, key.kid)); // @note The kid in the header says which published key to use. Mallory's key writes k1 and hopes.
    let input = format!("{}.{}", b64e(header.as_bytes()), b64e(payload.as_bytes())); // @note The signature covers these exact characters.
    let signer = SigningKey::from_slice(&unhex(key.d)).unwrap();
    let sig: Signature = signer.sign(input.as_bytes()); // @note The crate hashes the input with SHA-256 itself and uses an RFC 6979 nonce.
    format!("{}.{}", input, b64e(&sig.to_bytes())) // @note to_bytes gives r and s side by side, 32 bytes each, which is the JWS form.
}
// @end

fn signature_ok(input: &str, sig: &[u8], x: &str, y: &str) -> bool {
    let (Some(xb), Some(yb)) = (b64d(x), b64d(y)) else { return false };
    if xb.len() != 32 || yb.len() != 32 {
        return false;
    }
    let point = [&[4u8][..], &xb, &yb].concat();
    let (Ok(key), Ok(sig)) = (VerifyingKey::from_sec1_bytes(&point), Signature::from_slice(sig)) else { return false }; // @note from_sec1_bytes refuses a point that is not on the curve. from_slice refuses a signature that is not 64 bytes or has r or s out of range.
    key.verify(input.as_bytes(), &sig).is_ok()
}

#[derive(Clone, Debug, PartialEq)]
enum Value {
    Text(String),
    Whole(i64),
    Other,
}

// A flat JSON object: {"name":"text" or whole number, ...}. No nesting, no escapes, no repeated names, nothing after the }.
fn read_object(part: &str) -> Option<HashMap<String, Value>> {
    let text = String::from_utf8(b64d(part)?).ok()?; // @note Bytes that are not valid UTF-8 are refused.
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

fn validate(token: &str, jwks: &[&Key], nonce: Option<&str>, now: i64) -> String {
    // @step decode
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 { // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
        return "rejected: malformed".into();
    }
    let (Some(header), Some(claims), Some(sig)) = (read_object(parts[0]), read_object(parts[1]), b64d(parts[2])) else {
        return "rejected: malformed".into();
    };
    // @end
    // @step signature
    if header.get("alg") != Some(&Value::Text("ES256".into())) { // @note The relying party decides the algorithm, not the token. "none" and "HS256" are both refused.
        return "rejected: algorithm".into();
    }
    let Some(key) = jwks.iter().find(|k| header.get("kid") == Some(&Value::Text(k.kid.into()))) else { // @note Pick the key by its id. An id we do not know means no key, never a guess.
        return "rejected: unknown key".into();
    };
    if !signature_ok(&format!("{}.{}", parts[0], parts[1]), &sig, key.x, key.y) { // @note The signature is checked on the characters that arrived, with a key we fetched ourselves.
        return "rejected: bad signature".into();
    }
    // @end
    // @step claims
    if claims.get("iss") != Some(&Value::Text(ISSUER.into())) { // @note Exactly the issuer we asked. A token from another provider with a valid signature of its own still fails here.
        return "rejected: wrong issuer".into();
    }
    let azp_ok = claims.get("azp").is_none_or(|a| a == &Value::Text(CLIENT.into()));
    if claims.get("aud") != Some(&Value::Text(CLIENT.into())) || !azp_ok { // @note The token must be made for this app. A token for another app is real, but not for us.
        return "rejected: wrong audience".into();
    }
    let Some(Value::Whole(exp)) = claims.get("exp") else { return "rejected: expired".into() };
    if now >= exp + LEEWAY { // @note exp is the first second the token is no longer good.
        return "rejected: expired".into();
    }
    // @end
    // @step nonce
    match (nonce, claims.get("nonce")) { // @note The nonce must be there and equal the one stored in this browser's session. A missing one never matches.
        (Some(want), Some(Value::Text(got))) if want == got => {}
        _ => return "rejected: nonce mismatch".into(),
    }
    match claims.get("sub") {
        Some(Value::Text(sub)) => format!("accepted sub={}", sub),
        _ => "accepted sub=?".into(),
    }
    // @end
}

fn payload(iss: &str, sub: &str, aud: &str, nonce: &str) -> String {
    let tail = if nonce.is_empty() { String::new() } else { format!(r#","nonce":"{}""#, nonce) };
    format!(r#"{{"iss":"{}","sub":"{}","aud":"{}","exp":1700000600,"iat":1700000000,"auth_time":1699999950{}}}"#, iss, sub, aud, tail)
}

fn show(label: &str, token: &str, now: i64) {
    println!("{:<14}: {}", label, validate(token, &JWKS, Some(NONCE), now));
}

fn main() {
    let body = payload(ISSUER, "248289761001", CLIENT, NONCE);
    let token = sign(&body, &K1, None);
    let p: Vec<&str> = token.split('.').collect();
    println!("header        : {}", String::from_utf8(b64d(p[0]).unwrap()).unwrap());
    println!("payload       : {}", String::from_utf8(b64d(p[1]).unwrap()).unwrap());

    // RFC 7515 appendix A.3: the published ES256 example and its key, checked by our code
    let a3_input = "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ";
    let a3_sig = b64d("DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q").unwrap();
    let ok = signature_ok(a3_input, &a3_sig, "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0");
    println!("rfc 7515 A.3  : {}", if ok { "ok" } else { "WRONG" }); // @note The signature in the RFC's own example, checked by our code.

    show("genuine", &token, NOW);
    show("wrong key", &sign(&body, &MALLORY, None), NOW); // @note Signed with Mallory's key but claiming to be k1.
    show("edited sub", &format!("{}.{}.{}", p[0], b64e(payload(ISSUER, "1", CLIENT, NONCE).as_bytes()), p[2]), NOW); // @note Someone changed the user and kept the old signature.
    show("alg none", &format!("{}.{}.", b64e(br#"{"alg":"none","kid":"k1","typ":"JWT"}"#), p[1]), NOW); // @note A token that says it needs no signature at all.
    show("alg HS256", &sign(&body, &K1, Some(r#"{"alg":"HS256","kid":"k1","typ":"JWT"}"#)), NOW);
    show("unknown kid", &sign(&body, &K2, None), NOW);
    show("wrong iss", &sign(&payload("https://accounts.example.org", "248289761001", CLIENT, NONCE), &K1, None), NOW);
    show("other app", &sign(&payload(ISSUER, "248289761001", "photoprint-app", NONCE), &K1, None), NOW); // @note Signed by the right provider, for a different app.
    show("expired", &token, NOW + 700); // @note The same genuine token, 700 seconds later.
    show("wrong nonce", &sign(&payload(ISSUER, "248289761001", CLIENT, "n-an-old-one"), &K1, None), NOW);
    show("no nonce", &sign(&payload(ISSUER, "248289761001", CLIENT, ""), &K1, None), NOW);
}
