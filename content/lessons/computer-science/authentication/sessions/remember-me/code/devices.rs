// The devices page and the break-it lab: list remembered devices, revoke one or all, change the password, see what a leaked table gives, and compare rotation on and off.
// Uses the sha2 and hex crates. The "random" values are fixed so the output is the same every run; a real server uses the OS random generator (the getrandom or rand crate).
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const DAY: u64 = 86400;
const LIFE: u64 = 30 * DAY;
const GRACE: u64 = 10;
const POOL: [&str; 16] = [
    "b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
    "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
    "95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
    "d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
    "e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
    "64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
    "193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
    "77b494255f694ee6d7f073180bab9ac1e5b3f006109e6a8a1fc26b81a7e3fff1",
    "2010d060bdfed948dc572c1ace52581fad3e51986148e843be01054140d619b2",
    "8f19286009685b8bf72997480909f7145ab3c62de1354f8e6b312db3a9971693",
    "f288cffd0603821f0ecf4c4a20ec976d58fff4d4c5c76f7d9ff98ac5ea920906",
    "47ffdde7fe4c7c7777b042cdbad5406987f258a197f8920963fb98cd057f7a68",
    "7e7a3c52bb7249cc0fada06748dfa5bdba704ab7973fb211bd1c469b0346bbf3",
    "277ee9e56cb227988278277f432cb56925d45af709ec248de26cdcac5c37eb7f",
    "829da741aa7a2f50df89a0180d1169aac1f03cbfcc02b382ef0a2aee5b4c0376",
    "ee08eb502006828b34e2b2d4b0cb6c11bc054ff0cef708511e7023ee0d4da74d",
];

struct Row {
    user: String,
    device: String,
    hash: String,
    prev: String,
    rotated: u64,
    used: u64,
    expires: u64,
}
struct Server {
    rows: HashMap<String, Row>, // selector -> the row the database keeps
    used: usize,
    rotate: bool,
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

    fn issue(&mut self, user: &str, device: &str, now: u64) -> String {
        let (selector, validator) = (self.rand(6), self.rand(32));
        let row = Row { user: user.into(), device: device.into(), hash: sha(&validator), prev: String::new(), rotated: now, used: now, expires: now + LIFE };
        self.rows.insert(selector.clone(), row);
        format!("{}:{}", selector, validator)
    }

    fn redeem(&mut self, value: &str, now: u64) -> Outcome {
        if !well_formed(value) {
            return ("malformed", None, None);
        }
        let (selector, offered) = value.split_once(':').unwrap();
        let (hash, prev, rotated, expires, user) = match self.rows.get(selector) {
            None => return ("unknown", None, None),
            Some(r) => (r.hash.clone(), r.prev.clone(), r.rotated, r.expires, r.user.clone()),
        };
        let h = sha(offered);
        if same(&h, &hash) {
            if now >= expires {
                self.rows.remove(selector);
                return ("expired", None, None);
            }
            self.rows.get_mut(selector).unwrap().used = now;
            if !self.rotate {
                return ("ok", Some(user), None);
            }
            let validator = self.rand(32);
            let r = self.rows.get_mut(selector).unwrap();
            r.prev = hash;
            r.hash = sha(&validator);
            r.rotated = now;
            return ("ok", Some(user), Some(format!("{}:{}", selector, validator)));
        }
        if !prev.is_empty() && same(&h, &prev) && now - rotated <= GRACE && now < expires {
            return ("race", Some(user), None);
        }
        self.rows.remove(selector);
        ("theft", None, None)
    }

    // @step devices
    fn devices(&self, user: &str) -> Vec<String> {
        let mut mine: Vec<(&String, &Row)> = self.rows.iter().filter(|(_, r)| r.user == user).collect();
        mine.sort_by(|a, b| b.1.used.cmp(&a.1.used).then(a.0.cmp(b.0))); // @note Most recently used first.
        mine.iter().map(|(s, r)| format!("  {:<7} {}  last used day {}, expires day {}", r.device, s, r.used / DAY, r.expires / DAY)).collect() // @note Name, selector and times. The hash and the validator are never listed.
    }
    // @end

    // @step revoke
    fn revoke(&mut self, user: &str, selector: &str) -> bool {
        match self.rows.get(selector) {
            Some(r) if r.user == user => self.rows.remove(selector).is_some(), // @note A user may only revoke a row that is theirs. Without this check, anyone could end anyone's login by guessing a selector.
            _ => false,
        }
    }
    // @end

    // @step revoke-all
    fn revoke_all(&mut self, user: &str, keep: &str) -> usize {
        let before = self.rows.len();
        self.rows.retain(|s, r| r.user != user || s == keep); // @note Used for "log out everywhere" (keep the device that asked) and for a password change (keep nothing).
        before - self.rows.len()
    }
    // @end

    fn why(&mut self, value: &str, now: u64) -> &'static str {
        self.redeem(value, now).0
    }
}

fn say(label: &str, text: &str) {
    println!("{:<32}: {}", label, text);
}
fn word(b: bool, yes: &'static str, no: &'static str) -> &'static str {
    if b { yes } else { no }
}

fn main() {
    let mut s = Server { rows: HashMap::new(), used: 0, rotate: true };
    let laptop = s.issue("alice", "laptop", 0);
    let phone = s.issue("alice", "phone", 0);
    s.issue("alice", "tablet", 0);
    let phone = s.redeem(&phone, 2 * DAY).2.unwrap();
    let laptop = s.redeem(&laptop, 5 * DAY).2.unwrap();
    println!("devices on day 6 (most recent first)");
    for line in s.devices("alice") {
        println!("{}", line);
    }
    let ok = s.revoke("mallory", &phone[..12]);
    say("mallory revokes the phone", word(ok, "removed", "refused"));
    let ok = s.revoke("alice", &phone[..12]);
    say("alice revokes the phone", &format!("{}, {} left", word(ok, "removed", "refused"), s.rows.len()));
    let w = s.why(&phone, 7 * DAY);
    say("phone cookie on day 7", w);
    let n = s.revoke_all("alice", &laptop[..12]);
    say("log out everywhere, keep laptop", &format!("{} removed, {} left", n, s.rows.len()));
    let n = s.revoke_all("alice", "");
    say("password changed", &format!("{} removed, {} left", n, s.rows.len()));

    // A copy of the whole table. Is anything in it a cookie?
    let cookie = s.issue("alice", "laptop", 8 * DAY);
    let (selector, validator) = cookie.split_once(':').unwrap();
    let plain: HashMap<&str, &str> = HashMap::from([(selector, validator)]); // the design that stores the validator as it is
    say("leak, plain validators stored", &format!("the table holds alice's cookie: {}", word(format!("{}:{}", selector, plain[selector]) == cookie, "yes", "no")));
    let leaked = format!("{}:{}", selector, s.rows[selector].hash);
    let w = s.why(&leaked, 9 * DAY);
    say("leak, hashes stored", &format!("table value as a cookie: {}, rows left {}", w, s.rows.len()));

    // The same stolen copy, with rotation off and on.
    for rotate in [false, true] {
        s.rotate = rotate;
        let label = word(rotate, "rotation on", "rotation off");
        let mut mine = s.issue("alice", "laptop", 0);
        let copy = mine.clone();
        let r = s.redeem(&mine, 3 * DAY);
        if let Some(c) = r.2 {
            mine = c;
        }
        say(&format!("{}, alice day 3", label), r.0);
        let w = s.why(&copy, 10 * DAY);
        say(&format!("{}, thief day 10", label), w);
        if rotate {
            let w = s.why(&mine, 11 * DAY);
            say(&format!("{}, alice day 11", label), &format!("{} (the row is gone, she types her password)", w));
        } else {
            let w = s.why(&copy, 29 * DAY);
            say(&format!("{}, thief day 29", label), w);
            let w = s.why(&mine, 30 * DAY);
            say(&format!("{}, alice day 30", label), w);
        }
    }
}
