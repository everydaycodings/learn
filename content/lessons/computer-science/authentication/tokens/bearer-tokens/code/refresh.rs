// A refresh token store with three behaviours: no rotation, rotation only, and rotation with reuse detection.
// The standard library has no SHA-256, so this uses the sha2 crate.
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Copy, PartialEq)]
enum Mode {
    None,
    Rotate,
    Detect,
}

struct Rec {
    family: u32,
    used: bool,
    expires: i64,
}

struct Store {
    mode: Mode,
    tokens: HashMap<String, Rec>,
    revoked: HashSet<u32>,
    count: u32,
    families: u32,
}

const DAY: i64 = 86400;
const LIFETIME: i64 = 30 * DAY; // a refresh token works for thirty days from the moment it is made

fn sha(text: &str) -> String {
    Sha256::digest(text.as_bytes()).iter().map(|b| format!("{:02x}", b)).collect()
}

fn mint(n: u32) -> String {
    format!("rt_{}", &sha(&format!("demo-refresh-{}", n))[..32]) // @note Demo only: a counter makes the output repeatable. A real server draws 32 bytes from its secure random generator.
}

// @step store
impl Store {
    fn new(mode: Mode) -> Store {
        Store { mode, tokens: HashMap::new(), revoked: HashSet::new(), count: 0, families: 0 }
    }

    fn add(&mut self, family: u32, now: i64) -> String {
        self.count += 1;
        let token = mint(self.count);
        self.tokens.insert(sha(&token), Rec { family, used: false, expires: now + LIFETIME }); // @note Only the hash is stored. A stolen database does not hand out working tokens.
        token
    }

    fn login(&mut self, now: i64) -> String {
        self.families += 1; // @note Each sign-in starts a new family. Every token made by rotating it belongs to the same family.
        self.add(self.families, now)
    }
}
// @end

// @step rotate
fn decide(rec: Option<&Rec>, revoked: bool, now: i64) -> &'static str {
    match rec {
        None => "unknown",
        Some(_) if revoked => "revoked",
        Some(r) if now >= r.expires => "expired",
        Some(r) if r.used => "reuse", // @note A token already traded in should never come back. If it does, two parties hold a copy.
        Some(_) => "ok",
    }
}

impl Store {
    fn refresh(&mut self, token: &str, now: i64) -> (&'static str, Option<String>) {
        let key = sha(token);
        let family = self.tokens.get(&key).map(|r| r.family);
        let d = decide(self.tokens.get(&key), family.is_some_and(|f| self.revoked.contains(&f)), now);
        match d {
            "unknown" => return ("unknown token", None),
            "revoked" => return ("family revoked", None),
            "expired" => return ("expired", None),
            "reuse" => {
                if self.mode != Mode::Detect {
                    return ("refused: used before", None);
                }
                self.revoked.insert(family.unwrap()); // @note The server cannot tell who is who. It kills the whole family, so the thief's newest token dies too. Alice signs in again.
                return ("reuse: family revoked", None);
            }
            _ => {}
        }
        if self.mode == Mode::None {
            return ("ok", Some(token.to_string())); // @note Without rotation the same token works again and again until it expires.
        }
        self.tokens.get_mut(&key).unwrap().used = true; // @note Rotation: the old token is retired the moment it is traded in...
        ("ok", Some(self.add(family.unwrap(), now))) // @note ...and the answer carries a new one in the same family.
    }
}
// @end

// @step demo
fn story(title: &str, mode: Mode) {
    println!("{}", title);
    let mut s = Store::new(mode);
    let mut alice = s.login(0); // @note Alice signs in at second 0 and gets the first refresh token.
    let mut attacker = alice.clone(); // @note A copy leaks at second 100: from here two parties hold the same token.
    let mut step = |s: &mut Store, who_is_alice: bool, label: &str, at: i64| {
        let who = if who_is_alice { &mut alice } else { &mut attacker };
        let (status, next) = s.refresh(who, at);
        if let Some(n) = next {
            *who = n;
        }
        println!("{:<20}: {}", label, status);
    };
    step(&mut s, false, "attacker, minute 3", 200);
    step(&mut s, true, "alice, hour 1", 3600);
    step(&mut s, false, "attacker, day 10", 10 * DAY);
    step(&mut s, false, "attacker, day 29", 29 * DAY);
    step(&mut s, false, "attacker, day 45", 45 * DAY);
    step(&mut s, false, "attacker, day 70", 70 * DAY);
}

fn main() {
    println!("stored for token 1  : {}...", &sha(&mint(1))[..16]);
    story("no rotation", Mode::None);
    story("rotation only", Mode::Rotate);
    story("rotation and reuse detection", Mode::Detect);
}
// @end
