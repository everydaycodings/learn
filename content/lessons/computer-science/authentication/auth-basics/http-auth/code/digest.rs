// HTTP Digest authentication (RFC 7616) with qop=auth: the client's response, a server that stores only HA1 and refuses replays, and the RFC's own test vector. Uses the sha2 and md-5 crates.
use md5::Md5;
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

const REALM: &str = "example.com";
const USER: &str = "alice";
const PASSWORD: &str = "lantern-5e7b";
const NONCE: &str = "a41f90c3d27b6e58";
const CNONCE: &str = "9c3e51a7";

type Hash = fn(&str) -> String;

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}
fn sha256(t: &str) -> String {
    hex(&Sha256::digest(t.as_bytes()))
}
fn md5(t: &str) -> String {
    hex(&Md5::digest(t.as_bytes())) // RFC 7616 keeps MD5 for old clients and marks it NOT RECOMMENDED.
}

// @step ha1
fn ha1(h: Hash, user: &str, realm: &str, password: &str) -> String {
    h(&format!("{}:{}:{}", user, realm, password)) // @note Everything the server needs to remember about alice. The realm is inside, so the same password gives a different value on another site.
}

fn ha2(h: Hash, method: &str, uri: &str) -> String {
    h(&format!("{}:{}", method, uri)) // @note This part ties the response to one method and page, so a response for GET /reports does not fit DELETE /reports.
}
// @end

// @step response
fn response(h: Hash, h1: &str, nonce: &str, nc: &str, cnonce: &str, h2: &str) -> String {
    h(&format!("{}:{}:{}:{}:auth:{}", h1, nonce, nc, cnonce, h2)) // @note The password never appears. The server's nonce, the client's own cnonce and the counter nc make every response new.
}

fn client_response(h: Hash, user: &str, realm: &str, password: &str, method: &str, uri: &str, nonce: &str, nc: &str, cnonce: &str) -> String {
    response(h, &ha1(h, user, realm, password), nonce, nc, cnonce, &ha2(h, method, uri))
}
// @end

// @step server
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0, |d, (x, y)| d | (x ^ y)) == 0
}

struct Server {
    h: Hash,
    users: HashMap<String, String>, // @note users maps a name to HA1. The password itself is never stored.
    issued: HashSet<String>,
    last: HashMap<String, u32>,
}

impl Server {
    fn challenge(&mut self, nonce: &str) -> String {
        self.issued.insert(nonce.to_string()); // @note A real server picks the nonce at random, and may expire it. It is fixed here so the output repeats.
        format!("Digest realm=\"{}\", qop=\"auth\", algorithm=SHA-256, nonce=\"{}\"", REALM, nonce)
    }

    fn check(&mut self, user: &str, uri: &str, nonce: &str, nc: &str, cnonce: &str, resp: &str) -> &'static str {
        if !self.issued.contains(nonce) {
            return "401 stale nonce"; // @note Not issued, or let go: send a fresh challenge (RFC 7616 calls this stale).
        }
        let n = if nc.len() == 8 && nc.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) { u32::from_str_radix(nc, 16).unwrap() } else { 0 };
        if n == 0 {
            return "401 bad response";
        }
        if n <= *self.last.get(nonce).unwrap_or(&0) {
            return "401 replay"; // @note The count rises with every request on one nonce. A count that does not rise is a copy.
        }
        let Some(h1) = self.users.get(user) else { return "401 unknown user" };
        let want = response(self.h, h1, nonce, nc, cnonce, &ha2(self.h, "GET", uri));
        if !same(&want, resp) { // @note Constant-time comparison, as for any secret-derived value.
            return "401 bad response";
        }
        self.last.insert(nonce.to_string(), n); // @note Counted only after a valid response, so a stranger cannot use up alice's counts with junk.
        "200 OK"
    }
}
// @end

// @step demo
fn line(label: &str, text: &str) {
    println!("{:<19}: {}", label, text);
}

fn main() {
    let m = ["Mufasa", "http-auth@example.org", "Circle of Life", "GET", "/dir/index.html", "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", "00000001", "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ"];
    let rfc = |h: Hash| client_response(h, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7]);
    line("rfc 7616 sha-256", &rfc(sha256)); // @note The RFC 7616 section 3.9.1 example. The same code gives the published value.
    line("rfc 7616 md5", &rfc(md5));

    let h1 = ha1(sha256, USER, REALM, PASSWORD);
    line("alice ha1", &h1);
    line("userhash", &sha256(&format!("{}:{}", USER, REALM))); // @note With userhash=true the client sends this in place of the name, so the name is not on the wire.
    let mut server = Server { h: sha256, users: HashMap::from([(USER.to_string(), h1.clone())]), issued: HashSet::new(), last: HashMap::new() };
    line("challenge", &server.challenge(NONCE));

    fn alice(s: &mut Server, nc: u32, password: &str, nonce: &str) -> &'static str {
        let n = format!("{:08x}", nc);
        let resp = client_response(sha256, USER, REALM, password, "GET", "/reports", nonce, &n, CNONCE);
        s.check(USER, "/reports", nonce, &n, CNONCE, &resp)
    }
    line("alice response", &client_response(sha256, USER, REALM, PASSWORD, "GET", "/reports", NONCE, "00000001", CNONCE));
    line("first request", alice(&mut server, 1, PASSWORD, NONCE));
    line("sent again", alice(&mut server, 1, PASSWORD, NONCE)); // @note The same bytes a second time: the count did not rise.
    line("next request", alice(&mut server, 2, PASSWORD, NONCE));
    line("wrong password", alice(&mut server, 3, "guess", NONCE));
    line("stranger, junk nc", server.check(USER, "/reports", NONCE, "ffffffff", CNONCE, &"0".repeat(64)));
    line("alice, next count", alice(&mut server, 3, PASSWORD, NONCE)); // @note The junk did not spend count 3, so alice carries on.
    line("unknown nonce", alice(&mut server, 1, PASSWORD, "n-never-issued"));
    let stolen = response(sha256, &h1, NONCE, "00000004", "00ff00ff", &ha2(sha256, "GET", "/reports"));
    line("stolen ha1 only", server.check(USER, "/reports", NONCE, "00000004", "00ff00ff", &stolen)); // @note Someone who holds HA1 needs no password: HA1 is all the response is made from.
}
// @end
