// A Clear Key license server with a gate in front: check the ticket, read the request, check the ticket covers the key, answer with a JWK Set.
// Cargo.toml:  openssl = "=0.10.83"   base64 = "=0.22.1"   serde_json = "=1.0.157"
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use openssl::{hash::MessageDigest, memcmp, pkey::PKey, sign::Signer};
use serde_json::Value;

const SECRET: &str = "lighthouse-demo-secret"; // shared by the film service's backend, which mints tickets, and this server, which checks them
const KID: &str = "7c745cac571cf7d74128e25c83c9a84e"; // made up for this course
const KEY: &str = "8a2f2a112c8b2bb32350df1dc6e93ae1"; // key ID -> content key: this server knows one film
const OTHER: &str = "c3a1f07e92b64d58a0e7314b9d26c8f5"; // another film's key ID, which this server does not know
const NOW: i64 = 1798000010; // the server's clock, in seconds, fixed so every run prints the same

fn unhex(s: &str) -> Vec<u8> { (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect() }
fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{:02x}", x)).collect() }
fn b64url(h: &str) -> String { URL_SAFE_NO_PAD.encode(unhex(h)) } // RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
fn unb64url(text: &str) -> Option<Vec<u8>> {
    let raw = URL_SAFE_NO_PAD.decode(text).ok()?; // this engine refuses "=" padding and spare bits that are not zero
    if URL_SAFE_NO_PAD.encode(&raw) == text { Some(raw) } else { None }
}

// @step ticket
fn mac(payload: &str) -> String {
    let key = PKey::hmac(SECRET.as_bytes()).unwrap(); // @note HMAC-SHA-256 over the text of the claims. Only the backend and this server know the secret.
    let mut s = Signer::new(MessageDigest::sha256(), &key).unwrap();
    s.update(payload.as_bytes()).unwrap();
    hex(&s.sign_to_vec().unwrap())
}

fn mint(user: &str, kid: &str, device: &str, exp: i64, jti: &str) -> String {
    let payload = [user, kid, device, &exp.to_string(), jti].join("|"); // @note The claims: who, which film (by its key ID), which device, when it ends, and a unique ticket ID.
    format!("{}.{}", payload, mac(&payload))
}

fn verify(token: &str, now: i64) -> Result<String, &'static str> {
    let dot = token.rfind('.').ok_or("bad token")?;
    let claims: Vec<&str> = token[..dot].split('|').collect();
    if claims.len() != 5 || claims[3].is_empty() || !claims[3].bytes().all(|c| c.is_ascii_digit()) {
        return Err("bad token");
    }
    let (want, got) = (mac(&token[..dot]), &token[dot + 1..]);
    if want.len() != got.len() || !memcmp::eq(want.as_bytes(), got.as_bytes()) {
        return Err("bad signature"); // @note OpenSSL's memcmp::eq compares in constant time, after a length check because it needs equal lengths.
    }
    if now >= claims[3].parse::<i64>().map_err(|_| "bad token")? {
        return Err("token expired"); // @note The ticket is good for the seconds before exp. At exp it is already over.
    }
    Ok(claims[1].to_string())
}
// @end

// @step request
fn parse_request(text: &str) -> Result<(Vec<String>, String), &'static str> {
    let req: Value = serde_json::from_str(text).map_err(|_| "bad-json")?;
    let kids = req.get("kids").and_then(|k| k.as_array()).filter(|k| !k.is_empty() && k.iter().all(|x| x.is_string()));
    let typ = req.get("type").and_then(|t| t.as_str());
    let (Some(kids), Some(typ)) = (kids, typ) else { return Err("bad-shape") }; // @note "kids" must be a non-empty list of strings and "type" a string.
    if typ != "temporary" && typ != "persistent-license" {
        return Err("bad-type");
    }
    let mut out = Vec::new();
    for k in kids {
        match unb64url(k.as_str().unwrap()) {
            Some(raw) if raw.len() == 16 => out.push(hex(&raw)),
            _ => return Err("bad-kid"), // @note A key ID is exactly 16 bytes, written in base64url without padding.
        }
    }
    Ok((out, typ.to_string()))
}
// @end

// @step license
fn serve(token: &str, text: &str, now: i64) -> (u16, String) {
    let ticket_kid = match verify(token, now) {
        Ok(k) => k,
        Err(e) => return (401, e.to_string()), // @note Ticket first: a request without a good ticket is not even read.
    };
    let (kids, typ) = match parse_request(text) {
        Ok(v) => v,
        Err(e) => return (400, e.to_string()),
    };
    if kids.iter().any(|k| *k != ticket_kid) {
        return (403, "token does not cover this key ID".into()); // @note The ticket names one film's key ID. Asking for any other key is refused, even a known one.
    }
    if kids.iter().any(|k| k != KID) {
        return (404, "unknown-kid".into());
    }
    // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name. Written by hand to keep the members in the order of the spec's example.
    let keys: Vec<String> = kids.iter().map(|k| format!(r#"{{"kty":"oct","k":"{}","kid":"{}"}}"#, b64url(KEY), b64url(k))).collect();
    (200, format!(r#"{{"keys":[{}],"type":"{}"}}"#, keys.join(","), typ))
}
// @end

// @step show
fn ask(kind: &str, kids: &[&str]) -> String {
    let list: Vec<String> = kids.iter().map(|k| format!("\"{}\"", b64url(k))).collect();
    format!(r#"{{"kids":[{}],"type":"{}"}}"#, list.join(","), kind)
}

fn main() {
    let good = mint("alice", KID, "alice-phone", NOW + 300, "tok-0001");
    println!("ticket {}", good);
    println!("request {}", ask("temporary", &[KID]));
    let (status, license) = serve(&good, &ask("temporary", &[KID]), NOW);
    println!("{} {}", status, license);
    let parsed: Value = serde_json::from_str(&license).unwrap();
    println!("key back {}", hex(&unb64url(parsed["keys"][0]["k"].as_str().unwrap()).unwrap()));
    let cases: Vec<(&str, String, String, i64)> = vec![
        ("no ticket", String::new(), ask("temporary", &[KID]), NOW),
        ("edited ticket", good.replace("alice-phone", "mallory-pc"), ask("temporary", &[KID]), NOW),
        ("expired ticket", good.clone(), ask("temporary", &[KID]), NOW + 300),
        ("ticket for another film", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0002"), ask("temporary", &[KID]), NOW),
        ("two keys on one ticket", good.clone(), ask("temporary", &[KID, OTHER]), NOW),
        ("ticket for an unknown key", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0003"), ask("temporary", &[OTHER]), NOW),
        ("bad json", good.clone(), "{".to_string(), NOW),
        ("wrong session type", good.clone(), ask("forever", &[KID]), NOW),
        ("key ID in hex", good.clone(), format!(r#"{{"kids":["{}"],"type":"temporary"}}"#, KID), NOW),
        ("no key IDs", good.clone(), r#"{"kids":[],"type":"temporary"}"#.to_string(), NOW),
    ];
    for (label, token, text, now) in cases {
        let (status, body) = serve(&token, &text, now);
        println!("refused {}: {} {}", label, status, body);
    }
}
// @end
