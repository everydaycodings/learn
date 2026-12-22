// HTTP Basic authentication (RFC 7617) for real: build the header, check it, then show what a captured copy gives away.
use base64::{engine::general_purpose::STANDARD, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashSet;

const USER: &str = "alice";
const PASSWORD: &str = "lantern-5e7b";
const REALM: &str = "example.com";

// Compares every byte, with no early exit on the first difference.
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

// @step header
fn basic_header(user: &str, password: &str) -> String {
    format!("Basic {}", STANDARD.encode(format!("{user}:{password}"))) // @note user, a colon, the password, written as base64. Base64 only turns bytes into text. It hides nothing.
}
// @end

// @step server
fn parse_basic(header: Option<&str>) -> Option<(String, String)> {
    let b64 = header?.strip_prefix("Basic ")?; // @note No header, or another scheme: the server cannot read it.
    let raw = String::from_utf8(STANDARD.decode(b64).ok()?).ok()?; // @note Bad base64 or bad text ends here.
    let (u, p) = raw.split_once(':')?; // @note Split at the first colon. A user-id has no colon, so a colon in the password stays in the password.
    Some((u.to_string(), p.to_string()))
}

fn server(header: Option<&str>) -> String {
    match parse_basic(header) {
        None => format!("401 WWW-Authenticate: Basic realm=\"{REALM}\", charset=\"UTF-8\""), // @note 401 plus a challenge: the server says which scheme to use. RFC 9110 requires this header on a 401.
        Some((u, p)) if same(&u, USER) & same(&p, PASSWORD) => "200 OK".to_string(), // @note Both parts compared in constant time, and both always compared.
        Some(_) => "401 wrong user or password".to_string(), // @note The same message for a wrong user and a wrong password, so the reply does not say which exists.
    }
}
// @end

// @step sniff
fn sniff(captured: &str) -> String {
    String::from_utf8(STANDARD.decode(&captured[6..]).unwrap()).unwrap() // @note The attacker needs no key. Anyone who copies the header reads user:password.
}
// @end

fn answer(nonce: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(PASSWORD.as_bytes()).unwrap();
    mac.update(format!("{REALM}|{USER}|{nonce}").as_bytes());
    hex::encode(mac.finalize().into_bytes())
}

// @step once
fn challenge_login(spent: &mut HashSet<String>, nonce: &str, response: &str) -> &'static str {
    if !spent.insert(nonce.to_string()) {
        return "already used"; // @note The same copy, sent again, meets a nonce that is already spent.
    }
    if same(&answer(nonce), response) { "accepted" } else { "bad response" }
}
// @end

fn main() {
    // @step demo
    let sent = basic_header(USER, PASSWORD);
    println!("header sent          : {sent}");
    println!("no header            : {}", server(None));
    println!("right password       : {}", server(Some(&sent)));
    println!("wrong password       : {}", server(Some(&basic_header(USER, "guess"))));
    println!("read from the wire   : {}", sniff(&sent)); // @note A captured Basic header over plain HTTP is the password.
    println!("captured, sent again : {}", server(Some(&sent))); // @note Replay works: the header is the same every time.
    let (u, p) = parse_basic(Some(&basic_header(USER, "a:b:c"))).unwrap();
    println!("password with colons : {u}|{p}");
    let mut spent = HashSet::new();
    let copy = answer("n-7f3a9c");
    println!("challenge, first try : {}", challenge_login(&mut spent, "n-7f3a9c", &copy));
    println!("challenge, copy sent : {}", challenge_login(&mut spent, "n-7f3a9c", &copy)); // @note The copy gives away no password and cannot be sent again.
    // @end
}
