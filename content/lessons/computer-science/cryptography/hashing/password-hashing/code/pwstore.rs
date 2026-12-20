// Register, log in, and upgrade the cost at the next login, with the scrypt crate.
use scrypt::{scrypt, Params};
use std::collections::HashMap;
use subtle::ConstantTimeEq;

const WANT: u8 = 14; // @note The cost we want today: scrypt with N = 2^14, which needs 16 MiB for each hash. Raise it when your servers allow.

struct Site {
    db: HashMap<String, String>, // @note The "database": user name to one record string. Everything needed to check a password is inside it.
    hashes: u32, // @note Counts hash computations, so the output can show that an unknown user costs the same as a known one.
    dummy: String,
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}

fn cost_of(record: &str) -> u8 {
    record.split('$').nth(2).unwrap().split(',').next().unwrap().trim_start_matches("ln=").parse().unwrap()
}

impl Site {
    fn derive(&mut self, password: &str, salt: &[u8], ln: u8) -> [u8; 32] {
        self.hashes += 1;
        let mut out = [0u8; 32];
        scrypt(password.as_bytes(), salt, &Params::new(ln, 8, 1, 32).unwrap(), &mut out).unwrap(); // @note The password hash. The salt is a separate input, and N, r and p are the cost settings.
        out
    }

    // @step register
    fn make_record(&mut self, password: &str, ln: u8) -> String {
        let mut salt = [0u8; 16];
        getrandom::getrandom(&mut salt).unwrap(); // @note A fresh random 16-byte salt for every record, including every time the cost is raised.
        let h = self.derive(password, &salt, ln);
        format!("$scrypt$ln={ln},r=8,p=1${}${}", hex(&salt), hex(&h)) // @note The cost and the salt travel inside the record, so old records keep working after you change WANT.
    }

    fn register(&mut self, user: &str, password: &str, ln: u8) {
        let r = self.make_record(password, ln);
        self.db.insert(user.to_string(), r);
    }
    // @end

    // @step verify
    fn check(&mut self, record: &str, password: &str) -> bool {
        let parts: Vec<&str> = record.split('$').collect(); // @note A record has five pieces, the first one empty: $scheme$cost$salt$hash.
        let got = self.derive(password, &unhex(parts[3]), cost_of(record)); // @note Derive again with the cost and salt stored in the record, not with today's settings.
        parts[1] == "scrypt" && bool::from(got.ct_eq(&unhex(parts[4]))) // @note Compare in constant time, so the time taken does not tell how many characters matched.
    }
    // @end

    // @step login
    fn login(&mut self, user: &str, password: &str) -> bool {
        let Some(record) = self.db.get(user).cloned() else {
            let d = self.dummy.clone(); // @note A real record for a password nobody has. Unknown names are checked against it, so they cost the same time as records at today's cost. Records still at an older, lower cost answer faster: wrap them, as the text explains.
            self.check(&d, password); // @note Do the whole expensive step even though the answer is already no. A fast refusal would tell an attacker which names exist.
            return false;
        };
        if !self.check(&record, password) {
            return false;
        }
        if cost_of(&record) < WANT { // @note Only now do we hold the real password for a moment: the one time we can re-hash it.
            let fresh = self.make_record(password, WANT); // @note Replace the record with one at today's cost and a new salt. The user notices nothing.
            self.db.insert(user.to_string(), fresh);
        }
        true
    }
    // @end
}

fn word(ok: bool) -> &'static str {
    if ok { "accepted" } else { "refused" }
}

fn main() {
    let mut s = Site { db: HashMap::new(), hashes: 0, dummy: String::new() };
    s.dummy = s.make_record("no such user", WANT);
    s.register("alice", "hunter2", 12);
    println!("alice registered at cost {}", cost_of(&s.db["alice"]));
    let ok = s.login("alice", "hunter3");
    println!("wrong password : {}, cost stays {}", word(ok), cost_of(&s.db["alice"]));
    let ok = s.login("alice", "hunter2");
    println!("right password : {}, cost now {}", word(ok), cost_of(&s.db["alice"]));
    let ok = s.login("alice", "hunter2");
    println!("right again    : {}, cost stays {}", word(ok), cost_of(&s.db["alice"]));
    let before = s.hashes;
    let ok = s.login("mallory", "hunter2");
    println!("unknown user   : {}, hashes computed: {}", word(ok), s.hashes - before);
    let (a, b) = (s.make_record("hunter2", WANT), s.make_record("hunter2", WANT));
    println!("same password, two records equal: {}", if a == b { "True" } else { "False" });
}
