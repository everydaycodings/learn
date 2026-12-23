// A remember-me cookie that is split into a selector and a validator: issue it, redeem it with rotation, refuse bad ones, and catch a copy.
// Uses the sha2 and hex crates. The "random" values are fixed so the output is the same every run; a real server uses the OS random generator (the getrandom or rand crate).
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const DAY: u64 = 86400;
const LIFE: u64 = 30 * DAY;
const GRACE: u64 = 10;
const POOL: [&str; 7] = [
    "b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
    "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
    "95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
    "d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
    "e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
    "64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
    "193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
];

struct Row {
    user: String,
    hash: String,
    prev: String,
    rotated: u64,
    expires: u64,
}
struct Server {
    rows: HashMap<String, Row>, // selector -> the row the database keeps
    used: usize,
}
type Outcome = (&'static str, Option<String>, Option<String>);

fn sha(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0 // looks at every byte, never stops early
}
fn well_formed(v: &str) -> bool {
    let hex_ok = |s: &str| s.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c));
    match v.split_once(':') {
        Some((s, t)) => s.len() == 12 && t.len() == 64 && hex_ok(s) && hex_ok(t),
        None => false,
    }
}

impl Server {
    fn rand(&mut self, n: usize) -> String {
        self.used += 1;
        POOL[self.used - 1][..2 * n].to_string() // n pretend-random bytes as 2n hex characters
    }

    // @step issue
    fn issue(&mut self, user: &str, now: u64) -> String {
        let (selector, validator) = (self.rand(6), self.rand(32)); // @note The selector (12 hex characters) finds the row. The validator (64 hex characters, 256 bits) is the secret.
        self.rows.insert(selector.clone(), Row { user: user.into(), hash: sha(&validator), prev: String::new(), rotated: now, expires: now + LIFE }); // @note Only the hash of the validator is stored. A copy of this table is not a copy of any cookie.
        format!("{}:{}", selector, validator)
    }
    // @end

    // @step redeem
    fn redeem(&mut self, value: &str, now: u64) -> Outcome {
        if !well_formed(value) {
            return ("malformed", None, None); // @note Wrong shape: refuse before touching the table.
        }
        let (selector, offered) = value.split_once(':').unwrap();
        let (hash, prev, rotated, expires, user) = match self.rows.get(selector) {
            None => return ("unknown", None, None), // @note Never issued, or already revoked.
            Some(r) => (r.hash.clone(), r.prev.clone(), r.rotated, r.expires, r.user.clone()),
        };
        let h = sha(offered);
        if same(&h, &hash) { // @note Constant-time compare of two hashes: the time taken says nothing about where they differ.
            if now >= expires {
                self.rows.remove(selector);
                return ("expired", None, None); // @note The expiry is fixed when the cookie is issued. Rotating does not extend it.
            }
            let validator = self.rand(32);
            let r = self.rows.get_mut(selector).unwrap();
            r.prev = hash;
            r.hash = sha(&validator);
            r.rotated = now; // @note Rotation: a new validator at every use. The old hash is kept for a few seconds only.
            return ("ok", Some(user), Some(format!("{}:{}", selector, validator)));
        }
        if !prev.is_empty() && same(&h, &prev) && now - rotated <= GRACE && now < expires {
            return ("race", Some(user), None); // @note The validator replaced a moment ago: two tabs sent the same cookie. Let this one in, give no new cookie.
        }
        self.rows.remove(selector); // @note A known selector with an old or invented validator. Assume the cookie was copied and end this device's token.
        ("theft", None, None)
    }
    // @end
}

fn show((why, user, cookie): Outcome) -> String {
    match why {
        "ok" => format!("ok, {}, new cookie {}", user.unwrap(), cookie.unwrap()),
        "race" => format!("race, {}, no new cookie", user.unwrap()),
        _ => why.to_string(),
    }
}

fn main() {
    let mut s = Server { rows: HashMap::new(), used: 0 };
    let c0 = s.issue("alice", 0);
    println!("issue                    : cookie {}", c0);
    println!("stored                   : hash {}", s.rows[&c0[..12]].hash);
    let r1 = s.redeem(&c0, DAY);
    let c1 = r1.2.clone().unwrap();
    println!("day 1                    : {}", show(r1));
    let r = s.redeem(&c0, DAY + 3);
    println!("day 1 + 3 s, old cookie  : {}", show(r));
    let r = s.redeem(&c0, 2 * DAY);
    println!("day 2, old cookie        : {}, rows left {}", show(r), s.rows.len());
    let r = s.redeem(&c1, 2 * DAY);
    println!("day 2, newest cookie     : {}", show(r));
    let r = s.redeem("", 0);
    println!("empty cookie             : {}", show(r));
    let r = s.redeem("hello", 0);
    println!("not a cookie             : {}", show(r));
    let r = s.redeem(&format!("ffffffffffff:{}", "0".repeat(64)), 0);
    println!("unknown selector         : {}", show(r));
    let e = s.issue("alice", 0);
    let r = s.redeem(&e, LIFE);
    println!("exactly 30 days later    : {}", show(r));
    let f = s.issue("alice", 0);
    let r = s.redeem(&format!("{}{}", &f[..13], "0".repeat(64)), 60);
    println!("wrong validator          : {}, rows left {}", show(r), s.rows.len());
}
