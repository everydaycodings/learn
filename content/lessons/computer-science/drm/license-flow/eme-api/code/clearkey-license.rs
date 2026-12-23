// A Clear Key license server: read a license request, look up the keys, answer with a JWK Set. Rejects what it cannot trust.
// Cargo.toml:  base64 = "=0.22.1"   serde_json = "=1.0.157"
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::Value;

const KEYS: [(&str, &str); 1] = [("7c745cac571cf7d74128e25c83c9a84e", "8a2f2a112c8b2bb32350df1dc6e93ae1")]; // key ID -> content key, made up for this course

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

// @step base64url
fn b64url_encode(raw: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(raw) // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
}

fn b64url_decode(text: &str) -> Option<Vec<u8>> {
    let raw = URL_SAFE_NO_PAD.decode(text).ok()?; // @note This engine refuses "=" padding and spare bits that are not zero.
    if b64url_encode(&raw) == text { Some(raw) } else { None }
}
// @end

// @step parse-request
fn parse_request(text: &str) -> Result<(Vec<String>, String), &'static str> {
    let req: Value = serde_json::from_str(text).map_err(|_| "bad-json")?;
    let kids = req.get("kids").and_then(|k| k.as_array()).filter(|k| !k.is_empty() && k.iter().all(|x| x.is_string()));
    let typ = req.get("type").and_then(|t| t.as_str());
    let (Some(kids), Some(typ)) = (kids, typ) else { return Err("bad-shape") }; // @note "kids" must be a non-empty list of strings and "type" a string.
    if typ != "temporary" && typ != "persistent-license" {
        return Err("bad-type"); // @note These are the two MediaKeySessionType values.
    }
    let mut out = Vec::new();
    for k in kids {
        match b64url_decode(k.as_str().unwrap()) {
            Some(raw) if raw.len() == 16 => out.push(hex(&raw)),
            _ => return Err("bad-kid"), // @note A key ID is exactly 16 bytes, written in base64url without padding.
        }
    }
    Ok((out, typ.to_string()))
}
// @end

// @step build-license
fn serve(text: &str) -> Result<String, &'static str> {
    let (kids, typ) = parse_request(text)?;
    let mut keys = Vec::new();
    for kid in &kids {
        let Some((_, key)) = KEYS.iter().find(|(k, _)| k == kid) else { return Err("unknown-kid") }; // @note All or nothing: one unknown key ID refuses the whole request.
        // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name. Written by hand to keep the members in the order of the spec's example.
        keys.push(format!(r#"{{"kty":"oct","k":"{}","kid":"{}"}}"#, b64url_encode(&unhex(key)), b64url_encode(&unhex(kid))));
    }
    Ok(format!(r#"{{"keys":[{}],"type":"{}"}}"#, keys.join(","), typ))
}
// @end

fn main() {
    let kid_b64 = b64url_encode(&unhex("7c745cac571cf7d74128e25c83c9a84e"));
    let unknown = b64url_encode(&unhex("00112233445566778899aabbccddeeff"));
    println!("kid b64url: {}", kid_b64);
    println!("kid back: {}", hex(&b64url_decode(&kid_b64).unwrap()));
    let request = format!(r#"{{"kids":["{}"],"type":"temporary"}}"#, kid_b64);
    println!("request: {}", request);
    let license = serve(&request).unwrap();
    println!("license: {}", license);
    let parsed: Value = serde_json::from_str(&license).unwrap();
    println!("key back: {}", hex(&b64url_decode(parsed["keys"][0]["k"].as_str().unwrap()).unwrap()));
    let cases = [
        ("bad json", format!(r#"{{"kids":["{}"],"type":"temporary",}}"#, kid_b64)),
        ("kids not a list", format!(r#"{{"kids":"{}","type":"temporary"}}"#, kid_b64)),
        ("type permanent", format!(r#"{{"kids":["{}"],"type":"permanent"}}"#, kid_b64)),
        ("padded kid", format!(r#"{{"kids":["{}=="],"type":"temporary"}}"#, kid_b64)),
        ("unknown kid", format!(r#"{{"kids":["{}"],"type":"temporary"}}"#, unknown)),
        ("mixed kids", format!(r#"{{"kids":["{}","{}"],"type":"temporary"}}"#, kid_b64, unknown)),
        ("empty text", String::new()),
        ("not an object", "[]".to_string()),
        ("empty kids", r#"{"kids":[],"type":"temporary"}"#.to_string()),
        ("no type", format!(r#"{{"kids":["{}"]}}"#, kid_b64)),
        ("kid in hex", r#"{"kids":["7c745cac571cf7d74128e25c83c9a84e"],"type":"temporary"}"#.to_string()),
    ];
    for (label, text) in cases {
        println!("refused {}: {}", label, serve(&text).unwrap_err());
    }
}
