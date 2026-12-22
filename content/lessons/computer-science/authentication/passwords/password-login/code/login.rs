// A password login: sign-up rules, a stored record, a sign-in that tells nothing, an upgrade at the next login, a throttle.
// OWASP prefers Argon2id. PBKDF2 is used here because all five languages can do it with the standard tools, and it is the FIPS-approved choice.
// Cargo.toml: pbkdf2 = "=0.12.2", sha2 = "=0.10.8", hex = "=0.4.3", getrandom = "=0.2.15"
use sha2::Sha256;
use std::collections::HashMap;

const ITER: u32 = 600_000; // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Raise it over time; every record says which cost it was made with.
const OLD_ITER: u32 = 100_000; // @note What an account made years ago may still use.
const FREE_TRIES: u32 = 5; // @note Failures allowed before the account refuses to answer for a while.
const BLOCKLIST: [&str; 2] = ["correct horse battery staple", "password1234567"]; // @note A real one is a list of millions of breached and common passwords.
const GUESSES: [&str; 12] = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"];

type Db = HashMap<String, String>;
type Reply = (bool, &'static str, u32);

fn pbkdf2(password: &str, salt: &[u8], iterations: u32) -> [u8; 32] {
    let mut out = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<Sha256>(password.as_bytes(), salt, iterations, &mut out);
    out
}

fn same(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

// @step register
fn check_new(password: &str) -> &'static str {
    let n = password.chars().count(); // @note Count characters, not bytes. This listing uses plain ASCII; real input is normalised to Unicode NFC first.
    if n < 15 { return "too short"; } // @note NIST SP 800-63B-4: at least 15 characters when the password is the only factor.
    if n > 128 { return "too long"; } // @note Allow at least 64. A cap stops someone sending a megabyte to be hashed.
    if BLOCKLIST.contains(&password.to_lowercase().as_str()) { return "blocklist"; } // @note Refuse known passwords. There are no rules about capitals, digits or symbols.
    "ok"
}

fn make_record(password: &str, iterations: u32) -> String {
    let mut salt = [0u8; 16]; // @note A new random salt for every password, every time it is set.
    getrandom::getrandom(&mut salt).unwrap();
    format!("$pbkdf2-sha256$i={}${}${}", iterations, hex::encode(salt), hex::encode(pbkdf2(password, &salt, iterations))) // @note One record holds the algorithm, the cost, the salt and the hash.
}

fn register(db: &mut Db, name: &str, password: &str) -> &'static str {
    let why = check_new(password);
    if why == "ok" { db.insert(name.to_string(), make_record(password, ITER)); }
    why
}
// @end

// @step check
fn check(db: &mut Db, dummy: &str, name: &str, password: &str, pad: bool) -> Reply {
    let known = db.contains_key(name);
    let rec = if known { db[name].clone() } else { dummy.to_string() }; // @note An unknown name borrows the dummy record, so it takes the same path as a known one.
    let p: Vec<&str> = rec.split('$').collect();
    let iterations: u32 = p[2][2..].parse().unwrap(); // @note The record says which cost it was made with, so old and new records both work.
    let salt = hex::decode(p[3]).unwrap();
    let got = pbkdf2(password, &salt, iterations);
    let mut work = iterations;
    if pad && iterations < ITER {
        pbkdf2(password, &salt, ITER - iterations); // @note An old, cheaper record would answer faster and give itself away. Top it up to today's cost.
        work = ITER;
    }
    if !known || !same(&got, &hex::decode(p[4]).unwrap()) { // @note Compare in constant time, and refuse an unknown name here, after the work was done.
        return (false, "wrong user or password", work); // @note One answer for every failure.
    }
    if iterations < ITER { db.insert(name.to_string(), make_record(password, ITER)); } // @note The right password is in hand, so store it again at today's cost. Never re-hash the stored hash.
    (true, "welcome", work)
}
// @end

// @step throttle
fn login(db: &mut Db, dummy: &str, fails: &mut HashMap<String, u32>, name: &str, password: &str) -> Reply {
    if fails.get(name).copied().unwrap_or(0) >= FREE_TRIES { return (false, "try again later", 0); } // @note Counted for every name typed, real or not, so the refusal does not show who exists.
    let reply = check(db, dummy, name, password, true);
    let n = if reply.0 { 0 } else { fails.get(name).copied().unwrap_or(0) + 1 };
    fails.insert(name.to_string(), n);
    reply
}
// @end

fn naive(db: &Db, name: &str, password: &str) -> Reply { // the login to attack: quick exit, two messages, no limit
    let Some(rec) = db.get(name) else { return (false, "no such user", 0) };
    let p: Vec<&str> = rec.split('$').collect();
    let iterations: u32 = p[2][2..].parse().unwrap();
    let ok = hex::encode(pbkdf2(password, &hex::decode(p[3]).unwrap(), iterations)) == p[4];
    (ok, if ok { "welcome" } else { "wrong password" }, iterations)
}

fn fresh() -> Db {
    let mut db = Db::new();
    register(&mut db, "alice", "violet-teapot-marsh-47");
    db.insert("bob".to_string(), make_record("sunshine", OLD_ITER));
    db
}

fn yes(b: bool) -> &'static str {
    if b { "True" } else { "False" }
}

fn main() {
    let dummy = make_record("a password nobody types", ITER); // @note Made once at start-up, at today's cost. It is only ever used to burn time.
    let long = "x".repeat(129);
    for (label, pw) in [("\"Tr0ub4dor&3\"", "Tr0ub4dor&3"), ("\"correct horse battery staple\"", "correct horse battery staple"), ("129 characters", long.as_str()), ("\"violet-teapot-marsh-47\"", "violet-teapot-marsh-47")] {
        println!("policy {}: {}", label, check_new(pw));
    }
    let mut db = fresh();
    let alice = db["alice"].clone();
    let p: Vec<&str> = alice.split('$').collect();
    println!("record parts: algo={} {} salt={} bytes hash={} bytes", p[1], p[2], p[3].len() / 2, p[4].len() / 2);
    for (label, name, pw) in [("right password", "alice", "violet-teapot-marsh-47"), ("wrong password", "alice", "violet-teapot-marsh-48"), ("unknown user", "nobody", "violet-teapot-marsh-47")] {
        let (ok, message, work) = check(&mut db, &dummy, name, pw, true);
        println!("{}: {} {}, work {}", label, yes(ok), message, work);
    }
    println!("old account, wrong password, dummy only: work {}", check(&mut db, &dummy, "bob", "nope", false).2);
    println!("old account, wrong password, padded: work {}", check(&mut db, &dummy, "bob", "nope", true).2);
    let (ok, message, _) = check(&mut db, &dummy, "bob", "sunshine", true);
    println!("old account, right password: {} {}, now stored at {}", yes(ok), message, db["bob"].split('$').nth(2).unwrap());
    println!("stored hash typed as the password: {}", yes(check(&mut db, &dummy, "alice", p[4], true).0));
    let mut db = fresh();
    println!("attack 1, naive: alice -> {}, nobody -> {}", naive(&db, "alice", "x").1, naive(&db, "nobody", "x").1);
    println!("attack 1, fixed: alice -> {}, nobody -> {}", check(&mut db, &dummy, "alice", "x", true).1, check(&mut db, &dummy, "nobody", "x", true).1);
    println!("attack 2, naive work: alice {}, nobody {}", naive(&db, "alice", "x").2, naive(&db, "nobody", "x").2);
    println!("attack 2, fixed work: alice {}, nobody {}", check(&mut db, &dummy, "alice", "x", true).2, check(&mut db, &dummy, "nobody", "x", true).2);
    let found = GUESSES.iter().position(|g| naive(&db, "bob", g).0).unwrap() + 1;
    println!("attack 3, naive: found \"{}\" at guess {}", GUESSES[found - 1], found);
    let mut fails = HashMap::new();
    let (mut refused, mut hit) = (0, false);
    for g in GUESSES {
        let (ok, message, _) = login(&mut db, &dummy, &mut fails, "bob", g);
        if message == "try again later" { refused += 1; }
        hit |= ok;
    }
    println!("attack 3, throttled: {} guesses, {} refused, {}", GUESSES.len(), refused, if hit { "found" } else { "nothing found" });
}
