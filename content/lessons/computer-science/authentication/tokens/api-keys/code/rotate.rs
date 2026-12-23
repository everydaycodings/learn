// Rotating an API key without downtime, and answering a leak: two keys at once, a grace period, a scanner for committed keys, revoke first. The sha2 crate for the hash.
// Time is a number of seconds passed in, so the output is the same on every run. The helpers are the ones from the first listing.
use sha2::{Digest, Sha256};
use std::collections::HashMap;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn crc_hex(text: &str) -> String {
    let mut c: u32 = 0xffff_ffff;
    for &b in text.as_bytes() {
        c ^= b as u32;
        for _ in 0..8 {
            c = if c & 1 == 1 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 };
        }
    }
    format!("{:08x}", c ^ 0xffff_ffff)
}

fn make_key(env: &str, n: usize) -> String {
    let pick = |len: usize, salt: usize| hex(&(0..len).map(|j| ((n * 53 + j * 29 + salt * 17 + 11) % 256) as u8).collect::<Vec<u8>>());
    let body = format!("exa_{}_{}_{}", env, pick(4, 3), pick(20, 7));
    format!("{}_{}", body, crc_hex(&body))
}

fn parse_key(key: &str) -> Option<(String, String)> {
    let parts: Vec<&str> = key.split('_').collect();
    let shaped = parts.len() == 5
        && parts[0] == "exa"
        && (parts[1] == "live" || parts[1] == "test")
        && [8, 40, 8].iter().enumerate().all(|(i, n)| parts[i + 2].len() == *n)
        && parts[2..].concat().bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c));
    if shaped && crc_hex(&key[..key.rfind('_').unwrap()]) == parts[4] {
        Some((parts[2].to_string(), parts[3].to_string()))
    } else {
        None
    }
}

fn hash_secret(secret: &str) -> String {
    hex(&Sha256::digest(secret.as_bytes()))
}

fn same_text(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    let mut diff = a.len() ^ b.len();
    for i in 0..a.len().min(b.len()) {
        diff |= (a[i] ^ b[i]) as usize;
    }
    diff == 0
}

struct Row {
    hash: String,
    until: Option<u32>,
    revoked: bool,
    last_used: Option<u32>,
}

struct Store {
    rows: HashMap<String, Row>,
}

impl Store {
    fn issue(&mut self, key: &str) {
        let (id, secret) = parse_key(key).unwrap();
        self.rows.insert(id, Row { hash: hash_secret(&secret), until: None, revoked: false, last_used: None });
    }

    fn verify(&mut self, key: &str, now: u32) -> &'static str {
        let (id, secret) = match parse_key(key) {
            Some(p) => p,
            None => return "refused: malformed",
        };
        let row = match self.rows.get_mut(&id) {
            Some(r) => r,
            None => return "refused: unknown",
        };
        if !same_text(&row.hash, &hash_secret(&secret)) {
            return "refused: wrong";
        }
        if row.revoked {
            return "refused: revoked";
        }
        if row.until.map_or(false, |u| now >= u) {
            return "refused: expired";
        }
        row.last_used = Some(now);
        "ok"
    }

    // @step grace
    fn retire_at(&mut self, key: &str, t: u32) {
        self.rows.get_mut(&parse_key(key).unwrap().0).unwrap().until = Some(t); // @note Give the old key an end time instead of killing it. Programs still holding it keep working until then.
    }
    // @end

    // @step revoke
    fn revoke(&mut self, key: &str) {
        self.rows.get_mut(&parse_key(key).unwrap().0).unwrap().revoked = true; // @note Revoking is one flag on one row, and it takes effect on the next request. This is why the server keeps a row for every key.
    }
    // @end
}

// @step scan
fn scan(text: &str) {
    for (n, line) in text.split('\n').enumerate() {
        for i in 0..line.len().saturating_sub(66) {
            if line[i..].starts_with("exa_") { // @note The prefix is what makes a scan cheap and precise: only text starting with exa_ is a candidate.
                let cand = &line[i..i + 67];
                let verdict = if parse_key(cand).is_some() { "checksum fits" } else { "checksum fails, skipped" }; // @note A candidate whose checksum fails is a typo or a made-up example. Skipping it keeps alerts rare, so people act on them.
                println!("  line {}: {}... {}", n + 1, &cand[..21], verdict);
            }
        }
    }
}
// @end

fn main() {
    let mut s = Store { rows: HashMap::new() };
    // @step issue
    let old = make_key("live", 1);
    s.issue(&old); // @note The old key is already in use by Alice's script.
    let next = make_key("live", 3);
    s.issue(&next); // @note Make the second key while the first still works. Two keys, one program: that is the whole trick.
    // @end
    println!("t=0    old key in use           : {}", s.verify(&old, 0));
    println!("t=100  old, new one issued      : {}", s.verify(&old, 100));
    println!("t=150  new key                  : {}", s.verify(&next, 150));
    s.retire_at(&old, 200);
    println!("t=199  old key, grace period    : {}", s.verify(&old, 199));
    println!("t=200  old key, grace is over   : {}", s.verify(&old, 200));
    println!("t=250  new key                  : {}", s.verify(&next, 250));

    let last = if next.ends_with('0') { "1" } else { "0" };
    let file = format!("API_URL = \"https://api.example.com\"\nAPI_KEY = \"{}\"\nTYPO_KEY = \"{}{}\"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n", next, &next[..next.len() - 1], last);
    println!("leak: scanner on the committed file");
    scan(&file);
    s.revoke(&next);
    println!("t=300  revoked first            : {}", s.verify(&next, 300));
    println!("last use of the leaked key      : t={} (check it against your own traffic)", s.rows[&parse_key(&next).unwrap().0].last_used.unwrap());
    let replacement = make_key("live", 4);
    s.issue(&replacement);
    println!("t=310  replacement key          : {}", s.verify(&replacement, 310));
    println!("t=310  leaked key still in git  : {}", s.verify(&next, 310));
}
