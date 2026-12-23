// Per-session CSRF tokens: a stored token checked in constant time, and a signed double-submit token bound to the session with HMAC-SHA-256.
// Uses the hmac, sha2 and hex crates. The key and the counter are demo values: a real key is 32 random bytes kept out of the code.
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashMap;
use std::io::Read;

const KEY: &[u8] = b"example.com csrf demo key, not a secret";
const ALICE: &str = "2a35404b56616c77828d98a3aeb9c4cf";
const BOB: &str = "4f5a65707b86919ca7b2bdc8d3dee9f4";

// a counter that looks random, so that every run prints the same text
fn demo_token(n: usize) -> String {
    (0..16).map(|j| format!("{:02x}", (n * 53 + j * 7 + 3) % 256)).collect()
}

fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

struct Store {
    tokens: HashMap<String, String>,
    counter: usize,
}

impl Store {
    // @step issue
    fn issue(&mut self, sid: &str) -> String {
        if !self.tokens.contains_key(sid) {
            self.counter += 1;
            self.tokens.insert(sid.to_string(), demo_token(self.counter)); // @note A real server fills 16 bytes from the operating system's generator and writes them as hex: 128 bits. One token per session, so every form and script on the page can use it.
        }
        self.tokens[sid].clone()
    }
    // @end

    // @step check
    fn check(&self, sid: &str, submitted: Option<&str>) -> &'static str {
        let want = match self.tokens.get(sid) {
            Some(w) => w,
            None => return "refused (no token for this session)",
        };
        let got = match submitted {
            Some(g) if !g.is_empty() => g,
            _ => return "refused (token missing)", // @note Missing and empty are refused before comparing. Two empty strings are equal, and that must never count as a pass.
        };
        if same(want, got) { "accepted" } else { "refused (wrong token)" } // @note Constant time: the comparison does not stop at the first wrong character, so the response time says nothing about how much of a guess was right.
    }
    // @end
}

fn field(s: &str) -> String {
    format!("{}:{}", s.len(), s)
}

// @step sign
fn tag_of(sid: &str, rand: &str) -> String {
    let mut m = Hmac::<Sha256>::new_from_slice(KEY).unwrap();
    m.update(format!("{}{}", field(sid), field(rand)).as_bytes()); // @note HMAC-SHA-256 over the session id and the random value. Each field has its length in front, so moving a character from one to the other changes the bytes.
    hex::encode(m.finalize().into_bytes())
}

fn sign_token(sid: &str, rand: &str) -> String {
    format!("{}.{}", rand, tag_of(sid, rand)) // @note The token is the random value, a dot and the tag. It goes in a cookie and in the form, and nothing is stored on the server.
}
// @end

fn is_hex(s: &str, n: usize) -> bool {
    s.len() == n && s.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}

// @step verify-signed
fn check_signed(sid: &str, cookie: &str, submitted: &str) -> &'static str {
    if sid.is_empty() {
        return "refused (no session)";
    }
    if cookie.is_empty() || submitted.is_empty() {
        return "refused (token missing)";
    }
    if !same(cookie, submitted) {
        return "refused (cookie and field differ)"; // @note The cookie and the field must agree, as in the plain double-submit. This alone is not enough.
    }
    let (rand, tag) = match submitted.split_once('.') {
        Some((r, t)) if is_hex(r, 32) && is_hex(t, 64) => (r, t),
        _ => return "refused (malformed token)",
    };
    if !same(&tag_of(sid, rand), tag) {
        return "refused (tag does not fit this session)"; // @note The server computes the tag for this session itself. A planted value, or a token made for another session, has no tag that fits.
    }
    "accepted"
}
// @end

fn check_naive(cookie: &str, submitted: &str) -> &'static str {
    if !cookie.is_empty() && same(cookie, submitted) {
        "accepted (the cookie and the field agree, so anyone who can set a cookie passes)"
    } else {
        "refused"
    }
}

fn row(label: &str, value: &str) {
    println!("{:<22}: {}", label, value);
}

fn main() {
    let mut s = Store { tokens: HashMap::new(), counter: 0 };
    let alice = s.issue(ALICE);
    row("issue alice", &alice);
    row("issue alice again", if s.issue(ALICE) == alice { "same token" } else { "different token" });
    let bob = s.issue(BOB);
    row("issue bob", &bob);
    let mut raw = [0u8; 16];
    std::fs::File::open("/dev/urandom").unwrap().read_exact(&mut raw).unwrap();
    row("real generator", &format!("{} hex characters", hex::encode(raw).len()));
    row("right token", s.check(ALICE, Some(&alice)));
    row("no token", s.check(ALICE, None));
    row("empty string", s.check(ALICE, Some("")));
    row("wrong token", s.check(ALICE, Some(&demo_token(9))));
    row("bob's token", s.check(ALICE, Some(&bob)));
    row("one character changed", s.check(ALICE, Some(&format!("g{}", &alice[1..]))));
    row("no session", s.check(&"f".repeat(32), Some(&alice)));
    let signed = sign_token(ALICE, &demo_token(7));
    row("signed token", &signed);
    row("signed, right", check_signed(ALICE, &signed, &signed));
    row("signed, bob's session", check_signed(BOB, &signed, &signed));
    row("signed, planted cookie", check_signed(ALICE, "planted", "planted"));
    row("signed, field changed", check_signed(ALICE, &signed, &format!("{}0", &signed[..signed.len() - 1])));
    row("signed, nothing sent", check_signed(ALICE, &signed, ""));
    row("naive, planted cookie", check_naive("planted", "planted"));
}
