// Codes by text message, done carefully: an unbiased six-digit code, only a keyed hash stored, expiry, tries, single use and resend limits.
// Time and random bytes are passed in, so every run prints the same lines. Crates: hmac and sha2 (RustCrypto).
use hmac::{Hmac, Mac};
use sha2::Sha256;

const KEY: [u8; 32] = [
    0x9f, 0x2c, 0x61, 0xd0, 0xa4, 0x7b, 0xe8, 0x35, 0x12, 0xc7, 0xe0, 0xf9, 0x4a, 0x1d, 0x6b, 0x38,
    0xe5, 0x02, 0x7f, 0xc3, 0xb8, 0xa9, 0x4d, 0x16, 0x0e, 0x75, 0xc2, 0xa3, 0xf1, 0xb0, 0x8d, 0x47,
]; // the server's secret, never sent to a phone
const MOD: u64 = 1_000_000;
const TTL: i64 = 300; // seconds a code lives
const TRIES: u32 = 3; // wrong answers allowed per code
const GAP: i64 = 30; // seconds between two sends
const PER_HOUR: usize = 3; // sends allowed in any hour
const LIMIT32: u64 = (1u64 << 32) / MOD * MOD; // 4294000000

// @step bias
fn chances(values: u64, code: u64) -> u64 {
    values / MOD + if code < values % MOD { 1 } else { 0 } // @note How many of `values` equally likely inputs end on `code` after % 1000000.
}

fn unbiased_code(data: &[u8]) -> Option<String> {
    for block in data.chunks_exact(4) {
        let v = u32::from_be_bytes([block[0], block[1], block[2], block[3]]) as u64;
        if v < LIMIT32 {
            return Some(format!("{:06}", v % MOD)); // @note Below the limit, every code has exactly the same number of inputs.
        }
    }
    None // @note Every block was thrown away. The caller must supply more random bytes.
}
// @end

// @step issue
struct Rec { hash: String, expires: i64, tries: u32, used: bool }
struct Acct { user: &'static str, sends: Vec<i64>, rec: Option<Rec> }

fn hash_code(user: &str, code: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(&KEY).unwrap(); // @note Keyed, because a bare hash of six digits can be undone in a million tries.
    mac.update(format!("{}:{}", user, code).as_bytes());
    mac.finalize().into_bytes().iter().map(|b| format!("{:02x}", b)).collect()
}

fn issue(a: &mut Acct, now: i64, data: &[u8]) -> (&'static str, Option<String>) {
    if let Some(&last) = a.sends.last() {
        if now - last < GAP {
            return ("too-soon", None); // @note Resend limits protect the user's phone and your SMS bill.
        }
    }
    if a.sends.iter().filter(|&&t| now - t < 3600).count() >= PER_HOUR {
        return ("limit", None);
    }
    let Some(code) = unbiased_code(data) else { return ("need-more-bytes", None) };
    a.sends.push(now);
    a.rec = Some(Rec { hash: hash_code(a.user, &code), expires: now + TTL, tries: TRIES, used: false }); // @note Only the hash, the expiry and the counters are stored. The code itself goes to the SMS provider and is forgotten.
    ("sent", Some(code))
}
// @end

// @step check
fn same(x: &str, y: &str) -> bool {
    x.len() == y.len() && x.bytes().zip(y.bytes()).fold(0u8, |d, (p, q)| d | (p ^ q)) == 0
}

fn check(a: &mut Acct, typed: &str, now: i64) -> &'static str {
    let typed = typed.trim();
    if typed.is_empty() {
        return "empty"; // @note An empty answer is refused without spending a try.
    }
    let user = a.user;
    let Some(r) = a.rec.as_mut() else { return "no-code" };
    if r.used {
        return "used"; // @note Single use: a code that worked once never works again.
    }
    if now >= r.expires {
        return "expired"; // @note The code is dead at its expiry second, not one second later.
    }
    if r.tries == 0 {
        return "too-many-tries"; // @note Checked before the comparison, so a locked code cannot confirm a guess.
    }
    if same(&hash_code(user, typed), &r.hash) {
        r.used = true;
        return "accepted";
    }
    r.tries -= 1; // @note A wrong answer costs one try.
    "wrong"
}
// @end

// @step demo
fn show(label: &str, value: &str) {
    println!("{:<24} : {}", label, value);
}

fn acct() -> Acct {
    Acct { user: "alice", sends: vec![], rec: None }
}

fn main() {
    let ff = [255u8, 255, 255, 255];
    let b1 = [255u8, 255, 255, 255, 42, 92, 145, 7]; // the first block is thrown away, the second makes the code
    let b2 = [17u8, 200, 3, 99];
    let b3 = [5u8, 5, 5, 5];

    show("24-bit naive, code 000000", &format!("{} chances", chances(1 << 24, 0)));
    show("24-bit naive, code 999999", &format!("{} chances", chances(1 << 24, 999999)));
    show("32-bit naive, code 000000", &format!("{} chances", chances(1 << 32, 0)));
    show("32-bit naive, code 999999", &format!("{} chances", chances(1 << 32, 999999)));
    show("block ffffffff", &unbiased_code(&ff).unwrap_or("none, ask for more bytes".to_string()));
    show("blocks ffffffff 2a5c9107", &unbiased_code(&b1).unwrap());

    let mut a = acct();
    let (res, first) = issue(&mut a, 1000, &b1);
    let first = first.unwrap();
    show("send at 1000", &format!("{}, code {}", res, first));
    let r = a.rec.as_ref().unwrap();
    show("stored hash", &format!("{}...", &r.hash[..16]));
    show("stored expiry and tries", &format!("{} and {}", r.expires, r.tries));
    show("resend at 1010", issue(&mut a, 1010, &b2).0);
    let (res, second) = issue(&mut a, 1040, &b2);
    show("resend at 1040", &format!("{}, code {}", res, second.unwrap()));
    let (res, third) = issue(&mut a, 1100, &b3);
    let third = third.unwrap();
    show("resend at 1100", &format!("{}, code {}", res, third));
    show("resend at 1200", issue(&mut a, 1200, &b3).0);
    show("first code at 1110", check(&mut a, &first, 1110)); // @note Each send replaces the stored record, so earlier codes stop working.
    show("empty answer", check(&mut a, "  ", 1110));
    show("tries left", &a.rec.as_ref().unwrap().tries.to_string());
    show("newest code", check(&mut a, &third, 1111));
    show("same code again", check(&mut a, &third, 1112));

    let mut b = acct();
    let sent_b = issue(&mut b, 2000, &b2).1.unwrap();
    let wrong: Vec<&str> = (1..=3).map(|n| check(&mut b, &format!("00000{}", n), 2010)).collect();
    show("three wrong answers", &wrong.join(", "));
    show("right code after them", check(&mut b, &sent_b, 2020));

    let mut c = acct();
    let sent_c = issue(&mut c, 3000, &b2).1.unwrap();
    show("one second before expiry", check(&mut c, &sent_c, 3299));
    let mut d = acct();
    issue(&mut d, 3000, &b2);
    show("at the expiry second", check(&mut d, &sent_c, 3300));
}
// @end
