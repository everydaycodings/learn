// The practical pattern: short-lived signed access tokens (Ed25519, with a kid), and opaque refresh tokens kept only as hashes.
// Crates: ed25519-dalek, sha2, hmac, base64, hex. The JSON reader handles only a flat object of text and whole numbers, with no spaces.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

const ISSUER: &str = "https://auth.example.test";
const AUDIENCE: &str = "shop-api";
const LEEWAY: i64 = 30;

fn b64e(data: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(data)
}
fn b64d(text: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(text).ok()
}

#[derive(Clone, Debug, PartialEq)]
enum Value {
    Text(String),
    Whole(i64),
    Other,
}

fn read_object(part: &str) -> Option<HashMap<String, Value>> {
    let text = String::from_utf8(b64d(part)?).ok()?;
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

// @step keys
// The issuer's private seeds are RFC 8032 section 7.1 tests 1 and 2. Real keys come from a random generator and stay on the issuer.
fn seed(kid: &str) -> [u8; 32] {
    let hex = match kid {
        "k1" => "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
        _ => "4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb",
    };
    hex::decode(hex).unwrap().try_into().unwrap()
}

// What a server that checks tokens holds: public keys only, by key id. k2 signs now. k1 is retired but still listed, until its last token has expired.
fn key_set() -> HashMap<&'static str, &'static str> {
    HashMap::from([
        ("k1", "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"), // @note A fixed list inside our own code. The kid picks an entry from it. It is never a file name, a URL or a database query.
        ("k2", "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c"),
    ])
}

fn issue(kid: &str, header: Option<&str>, payload: Option<&str>) -> String {
    let header = header.map(String::from).unwrap_or_else(|| format!(r#"{{"alg":"EdDSA","kid":"{}","typ":"at+jwt"}}"#, kid)); // @note typ at+jwt says this is an access token (RFC 9068). An ID token from the same issuer would carry a different typ.
    let payload = payload.map(String::from).unwrap_or_else(|| format!(r#"{{"iss":"https://auth.example.test","sub":"alice","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-{}"}}"#, kid));
    let signing_input = format!("{}.{}", b64e(header.as_bytes()), b64e(payload.as_bytes()));
    let signature = SigningKey::from_bytes(&seed(kid)).sign(signing_input.as_bytes()); // @note Ed25519 needs no hash choice and no random nonce. The same input always gives the same 64 bytes.
    format!("{}.{}", signing_input, b64e(&signature.to_bytes()))
}
// @end

fn verify(token: &str, now: i64, keys: &HashMap<&str, &str>) -> String {
    // @step verify
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return "rejected: malformed".into();
    }
    let (Some(header), Some(signature)) = (read_object(parts[0]), b64d(parts[2])) else {
        return "rejected: malformed".into();
    };
    if header.get("alg") != Some(&Value::Text("EdDSA".into())) { // @note The algorithm is fixed by our key set, which holds only Ed25519 keys. A header that asks for HS256 or none is refused before any key is touched.
        return "rejected: algorithm".into();
    }
    if header.get("typ") != Some(&Value::Text("at+jwt".into())) { // @note A signed ID token, or a token for another purpose, is refused here even though the issuer signed it.
        return "rejected: wrong type".into();
    }
    let public = match header.get("kid") {
        Some(Value::Text(kid)) => keys.get(kid.as_str()), // @note A lookup in a fixed set. A kid we do not know is a rejection, never a reason to fetch anything.
        _ => None,
    };
    let Some(public) = public else { return "rejected: unknown key".into() };
    let key = VerifyingKey::from_bytes(&hex::decode(public).unwrap().try_into().unwrap()).unwrap();
    let signed = format!("{}.{}", parts[0], parts[1]);
    let good = Signature::from_slice(&signature).is_ok_and(|s| key.verify_strict(signed.as_bytes(), &s).is_ok()); // @note verify_strict also refuses signatures a plain verify would take, such as ones with a malleable s. A wrong length is an error, not a panic.
    if !good {
        return "rejected: bad signature".into();
    }
    let Some(claims) = read_object(parts[1]) else { return "rejected: malformed".into() };
    let Some(Value::Whole(exp)) = claims.get("exp") else { return "rejected: bad exp".into() };
    if now >= exp + LEEWAY { // @note A short life is the revocation plan for access tokens: this one is good for 900 seconds.
        return "rejected: expired".into();
    }
    if claims.get("iss") != Some(&Value::Text(ISSUER.into())) {
        return "rejected: wrong issuer".into();
    }
    if claims.get("aud") != Some(&Value::Text(AUDIENCE.into())) {
        return "rejected: wrong audience".into();
    }
    let sub = match claims.get("sub") { Some(Value::Text(t)) => t.clone(), _ => "?".into() };
    format!("accepted sub={}", sub)
    // @end
}

// @step refresh
struct Record {
    family: u32,
    used: bool,
}

#[derive(Default)]
struct Server {
    store: HashMap<String, Record>, // sha256 of a refresh token -> its record. The tokens themselves are never stored.
    revoked: HashSet<u32>,          // families of tokens that must stop working
    issued: u32,
}

fn sum(text: &str) -> Vec<u8> {
    Sha256::digest(text.as_bytes()).to_vec()
}

impl Server {
    fn new_refresh(&mut self, family: u32) -> String {
        self.issued += 1;
        let token = b64e(&sum(&format!("demo refresh token {}", self.issued))); // @note Fixed here so the output repeats. A real server fills 32 bytes from the operating system's random generator (the getrandom crate).
        self.store.insert(hex::encode(sum(&token)), Record { family, used: false }); // @note A plain SHA-256 is enough for a value with 256 bits of randomness: there is nothing to guess, so no salt or slow hash is needed. A stolen table cannot be turned back into tokens.
        token
    }

    fn rotate(&mut self, token: &str) -> (String, Option<String>) {
        let Some(record) = self.store.get_mut(&hex::encode(sum(token))) else { return ("rejected: unknown token".into(), None) };
        let family = record.family;
        if self.revoked.contains(&family) {
            return ("rejected: family revoked".into(), None);
        }
        if record.used { // @note A token that was already exchanged is being shown again. The honest client holds the newer one, so someone has a copy. Cancel the whole family.
            self.revoked.insert(family);
            return ("rejected: reuse detected, family revoked".into(), None);
        }
        record.used = true; // @note In a real database this is one atomic update (set used where used is false), or two requests at once could both win.
        let next = self.new_refresh(family);
        (format!("accepted, token {} issued", self.issued), Some(next))
    }
}
// @end

fn main() {
    // @step demo
    let now = 1700000300;
    let keys = key_set();
    let (t2, t1) = (issue("k2", None, None), issue("k1", None, None));
    println!("access k2          : {}", verify(&t2, now, &keys));
    println!("access k1          : {}", verify(&t1, now, &keys)); // @note Tokens signed with the old key keep working while it stays in the set.
    println!("k1 removed         : {}", verify(&t1, now, &HashMap::from([("k2", keys["k2"])]))); // @note After rotation is finished, the old key leaves the set and its tokens stop working.

    // What someone who knows our public key could send. None of it gets in.
    let p2: Vec<&str> = t2.split('.').collect();
    let confused = format!("{}.{}", b64e(br#"{"alg":"HS256","kid":"k2","typ":"at+jwt"}"#), p2[1]);
    let mut mac = Hmac::<Sha256>::new_from_slice(&hex::decode(keys["k2"]).unwrap()).unwrap(); // @note The public key is public, so anyone can use its bytes as an HMAC secret. A server that lets the header choose HS256 would accept this.
    mac.update(confused.as_bytes());
    println!("alg HS256 + pubkey : {}", verify(&format!("{}.{}", confused, b64e(&mac.finalize().into_bytes())), now, &keys));
    println!("alg none           : {}", verify(&format!("{}.{}.", b64e(br#"{"alg":"none","kid":"k2","typ":"at+jwt"}"#), p2[1]), now, &keys));
    println!("kid ../../etc      : {}", verify(&issue("k2", Some(r#"{"alg":"EdDSA","kid":"../../etc","typ":"at+jwt"}"#), None), now, &keys));
    println!("id token           : {}", verify(&issue("k2", Some(r#"{"alg":"EdDSA","kid":"k2","typ":"id+jwt"}"#), None), now, &keys));
    let edited = format!("{}.{}.{}", p2[0], b64e(br#"{"iss":"https://auth.example.test","sub":"root","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-k2"}"#), p2[2]);
    println!("edited sub         : {}", verify(&edited, now, &keys));
    println!("expired            : {}", verify(&t2, now + 700, &keys));

    let mut server = Server::default();
    let r1 = server.new_refresh(1);
    println!("login              : token 1 issued, store holds {} record", server.store.len());
    println!("store key 1        : {}", hex::encode(sum(&r1)));
    let (msg, r2) = server.rotate(&r1);
    println!("rotate 1           : {}", msg);
    let (msg, r3) = server.rotate(&r2.unwrap());
    println!("rotate 2           : {}", msg);
    println!("replay 1           : {}", server.rotate(&r1).0); // @note The attacker, or the honest client, shows token 1 again after it was exchanged.
    println!("rotate 3           : {}", server.rotate(&r3.unwrap()).0); // @note Token 3 was valid a moment ago. The family is revoked, so now the user has to sign in again.
    println!("random string      : {}", server.rotate("not-a-token").0);
    // @end
}
