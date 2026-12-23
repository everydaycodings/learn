// Magic links: make a random token, keep only its hash, and confirm it once, in time, in the browser that asked. The sha2 crate for the hash.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
use sha2::{Digest, Sha256};
use std::io::Read;

const TTL: u32 = 600; // a link works for 10 minutes
const MAX_ACTIVE: usize = 3; // live links one account may hold
const USERS: [&str; 2] = ["alice@example.com", "bob@example.com"];
const GENERIC: &str = "If that address has an account, we sent a link.";

fn pretend(n: usize) -> Vec<u8> {
    (0..32).map(|j| ((n * 53 + j * 29 + 11) % 256) as u8).collect()
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

// @step make
fn make_token(raw: &[u8]) -> String {
    hex(raw) // @note 32 bytes from a secure random generator, written as 64 hex characters. That is 256 bits: nobody can guess it, so the token itself is the whole secret.
}

fn hash_token(token: &str) -> String {
    hex(&Sha256::digest(token.as_bytes())) // @note The table keeps only this fingerprint. A fast hash is right here: the token is random and 256 bits long, so there is nothing to guess and a slow hash would only cost time.
}
// @end

struct Row {
    user: String,
    hash: String,
    device: String,
    expires: u32,
    used: bool,
}

struct Server {
    rows: Vec<Row>, // what the server keeps
    mails: usize,
}

impl Server {
    // @step request
    fn request_link(&mut self, email: &str, device: &str, token: &str, now: u32) -> &'static str {
        if !USERS.contains(&email) {
            return GENERIC; // @note The same answer for an address with no account, so the form cannot be used to find out who has one. No mail is sent.
        }
        let live: Vec<usize> = (0..self.rows.len())
            .filter(|&i| self.rows[i].user == email && !self.rows[i].used && now < self.rows[i].expires)
            .collect();
        if live.len() >= MAX_ACTIVE {
            self.rows.remove(live[0]); // @note A fourth link retires the oldest live one, so one account never holds many working links.
        }
        self.rows.push(Row { user: email.to_string(), hash: hash_token(token), device: device.to_string(), expires: now + TTL, used: false }); // @note The device is the id from a cookie set in the browser that asked. The token itself is not stored, only its hash.
        self.mails += 1;
        GENERIC
    }
    // @end

    fn preview(&self, _token: &str) -> &'static str {
        "confirm page" // a GET shows a page with a button and changes nothing
    }

    // @step confirm
    fn confirm(&mut self, token: &str, device: &str, now: u32) -> String {
        let h = hash_token(token);
        let row = match self.rows.iter_mut().find(|r| same(&r.hash, &h)) { // @note Hash what arrived and look for that hash. The compare does not stop at the first difference.
            Some(r) => r,
            None => return "unknown".into(),
        };
        if row.used {
            return "already used".into();
        }
        if now >= row.expires {
            return "expired".into(); // @note The link is dead from the very second its time is up.
        }
        if !same(&row.device, device) {
            return "wrong device".into(); // @note Another browser holds the link. It is refused and the link is not used up, so the real owner can still finish.
        }
        row.used = true; // @note Single use. A real table does this as one UPDATE ... WHERE used = false, so two clicks at once cannot both win.
        format!("signed in as {}", row.user)
    }
    // @end
}

fn line(label: &str, value: impl std::fmt::Display) {
    println!("{:<27}: {}", label, value);
}

fn main() {
    let mut fresh = [0u8; 32];
    std::fs::File::open("/dev/urandom").unwrap().read_exact(&mut fresh).unwrap();
    line("real token", format!("{} hex characters, 256 bits", make_token(&fresh).len()));
    let mut s = Server { rows: vec![], mails: 0 };
    let t1 = make_token(&pretend(1));
    line("token, first 16", &t1[..16]);
    line("stored hash, first 16", &hash_token(&t1)[..16]);
    line("request, alice", s.request_link("alice@example.com", "d-4f2a", &t1, 0));
    line("request, nobody", s.request_link("nobody@example.com", "d-1", &make_token(&pretend(8)), 0));
    line("mails sent", s.mails);
    line("scanner GET", format!("{}, link {}", s.preview(&t1), if s.rows[0].used { "used" } else { "still unused" }));
    line("alice POST", s.confirm(&t1, "d-4f2a", 30));
    line("alice POST again", s.confirm(&t1, "d-4f2a", 31));
    s.rows.clear();
    let t2 = make_token(&pretend(2));
    s.request_link("alice@example.com", "d-4f2a", &t2, 100);
    line("other browser", s.confirm(&t2, "d-9b11", 110));
    line("right browser after", s.confirm(&t2, "d-4f2a", 111));
    s.rows.clear();
    let t3 = make_token(&pretend(3));
    s.request_link("alice@example.com", "d-4f2a", &t3, 200);
    line("ten minutes late", s.confirm(&t3, "d-4f2a", 800));
    line("never issued", s.confirm(&make_token(&pretend(9)), "d-4f2a", 5));
    s.rows.clear();
    let tokens: Vec<String> = [4, 5, 6, 7].iter().map(|&n| make_token(&pretend(n))).collect();
    for (i, t) in tokens.iter().enumerate() {
        s.request_link("alice@example.com", "d-4f2a", t, i as u32);
    }
    line("live after 4 requests", s.rows.len());
    line("oldest of the four", s.confirm(&tokens[0], "d-4f2a", 5));
}
