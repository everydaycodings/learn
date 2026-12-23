// API keys: make a key with a prefix and a checksum, read it back, keep only a hash of its secret, and check it. The sha2 crate for the hash.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::Read;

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

// @step make
fn make_key(env: &str, id: &[u8], secret: &[u8]) -> String {
    let body = format!("exa_{}_{}_{}", env, hex(id), hex(secret)); // @note Service name, environment, a public id (4 bytes) and the secret (20 bytes, 160 bits), all joined by underscores. Bytes are written as hex.
    format!("{}_{}", body, crc_hex(&body)) // @note The checksum is a CRC-32 of everything before it, written as 8 hex characters. It catches typos. It is not secret and not a defence.
}
// @end

fn pretend(n: usize) -> (Vec<u8>, Vec<u8>) {
    let pick = |len: usize, salt: usize| (0..len).map(|j| ((n * 53 + j * 29 + salt * 17 + 11) % 256) as u8).collect::<Vec<u8>>();
    (pick(4, 3), pick(20, 7))
}

// @step parse
struct Parsed {
    env: String,
    id: String,
    secret: String,
}

fn parse_key(key: &str) -> Result<Parsed, &'static str> {
    if key.is_empty() {
        return Err("empty"); // @note An empty key is its own answer, so the log says what really happened.
    }
    let parts: Vec<&str> = key.split('_').collect();
    let shaped = parts.len() == 5
        && parts[0] == "exa"
        && (parts[1] == "live" || parts[1] == "test")
        && [8, 40, 8].iter().enumerate().all(|(i, n)| parts[i + 2].len() == *n)
        && parts[2..].concat().bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c));
    if !shaped {
        return Err("shape"); // @note Anything that is not exactly this shape is refused before any database is asked: wrong length, capital letters, other characters.
    }
    if crc_hex(&key[..key.rfind('_').unwrap()]) != parts[4] {
        return Err("checksum"); // @note A typo or a cut-off paste fails here, with no database work.
    }
    Ok(Parsed { env: parts[1].to_string(), id: parts[2].to_string(), secret: parts[3].to_string() })
}
// @end

// @step store
fn hash_secret(secret: &str) -> String {
    hex(&Sha256::digest(secret.as_bytes())) // @note A plain fast hash is right here. The secret is 160 random bits, so there is nothing to guess; a slow hash would only slow every request.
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
    label: String,
    hash: String,
    scopes: Vec<String>,
    revoked: bool,
}

struct Store {
    rows: HashMap<String, Row>,
    lookups: u32,
}

impl Store {
    fn issue(&mut self, label: &str, env: &str, id: &[u8], secret: &[u8], scopes: &[&str]) -> String {
        let key = make_key(env, id, secret);
        let p = parse_key(&key).unwrap();
        self.rows.insert(p.id, Row { label: label.to_string(), hash: hash_secret(&p.secret), scopes: scopes.iter().map(|s| s.to_string()).collect(), revoked: false }); // @note The row holds the id, a hash of the secret and the rules. The secret itself is never written down.
        key // @note The only time the full key exists on the server. The caller shows it once.
    }
    // @end

    // @step verify
    fn verify(&mut self, key: &str, need: &str) -> String {
        let p = match parse_key(key) {
            Ok(p) => p,
            Err(why) => return format!("refused: {}", why),
        };
        self.lookups += 1;
        let row = match self.rows.get(&p.id) { // @note The id is public, so looking it up by id is fine. The secret part never goes into a query.
            Some(r) => r,
            None => return "refused: unknown".to_string(),
        };
        if !same_text(&row.hash, &hash_secret(&p.secret)) { // @note Compare hashes in constant time. A match on the id alone proves nothing.
            return "refused: wrong".to_string();
        }
        if row.revoked {
            return "refused: revoked".to_string(); // @note Checked after the secret, so a guesser never learns which ids are revoked.
        }
        if !row.scopes.iter().any(|s| s == need) {
            return "refused: scope".to_string(); // @note Least privilege: this key may read invoices, nothing else.
        }
        format!("ok ({})", row.label)
    }
    // @end
}

fn main() {
    let mut rb = [0u8; 24];
    std::fs::File::open("/dev/urandom").unwrap().read_exact(&mut rb).unwrap();
    let real = make_key("live", &rb[..4], &rb[4..]);
    println!("real key from the secure generator: {} characters, shape {}", real.len(), parse_key(&real).map(|_| "ok").unwrap_or_else(|e| e));
    println!("crc32 of \"123456789\"              : {}", crc_hex("123456789"));

    let mut s = Store { rows: HashMap::new(), lookups: 0 };
    let (idb, secb) = pretend(1);
    let key = s.issue("billing-report", "live", &idb, &secb, &["invoices:read"]);
    let p = parse_key(&key).unwrap();
    println!("key, shown once                   : {}", key);
    println!("parts                             : env {}, id {}, secret {}...", p.env, p.id, &p.secret[..8]);
    let hash = s.rows[&p.id].hash.clone();
    println!("stored row                        : id {}, hash {}..., scopes {}", p.id, &hash[..16], s.rows[&p.id].scopes.join(","));
    let found = s.rows.values().any(|r| r.hash.contains(&p.secret) || r.label.contains(&p.secret));
    println!("secret anywhere in the store      : {}", if found { "yes" } else { "no" });
    println!("good key                          : {}", s.verify(&key, "invoices:read"));
    println!("good key, wants invoices:write    : {}", s.verify(&key, "invoices:write"));
    println!("empty key                         : {}", s.verify("", "invoices:read"));
    let typo = format!("{}{}", &key[..key.len() - 1], if key.ends_with('0') { "1" } else { "0" });
    println!("one character changed             : {}", s.verify(&typo, "invoices:read"));
    let (oid, osec) = pretend(2);
    println!("unknown id                        : {}", s.verify(&make_key("live", &oid, &osec), "invoices:read"));
    println!("right id, wrong secret            : {}", s.verify(&make_key("live", &idb, &osec), "invoices:read"));
    let body = format!("exa_live_{}_{}", p.id, &hash[..40]);
    println!("the stored hash used as the key   : {}", s.verify(&format!("{}_{}", body, crc_hex(&body)), "invoices:read"));
    s.rows.get_mut(&p.id).unwrap().revoked = true;
    println!("after revoking                    : {}", s.verify(&key, "invoices:read"));
    println!("database lookups                  : {} of 8 requests", s.lookups);
}
