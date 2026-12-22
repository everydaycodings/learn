// The server side of alice's second factor: replay, a limit on wrong guesses, recovery codes stored hashed, and a phishing relay. Crates: hmac, sha1, sha2 (RustCrypto).
use hmac::{Hmac, Mac};
use sha1::Sha1;
use sha2::{Digest, Sha256};
use std::collections::HashSet;

const KEY: [u8; 20] = [0x3a, 0x9c, 0x5e, 0x71, 0xb0, 0x4d, 0x82, 0xf6, 0xc1, 0xe7, 0xa0, 0x9b, 0x5d, 0x3f, 0x24, 0x68, 0xac, 0xe0, 0x13, 0x57]; // alice's 20-byte secret
const NOW: i64 = 1_700_000_000; // the moment alice types her code: 20 seconds into step 56666666
const LIMIT: u32 = 5; // wrong submissions before the account locks
const WINDOW: i64 = 1; // steps either side of now that are accepted

fn hotp(counter: i64) -> String {
    let mut mac = Hmac::<Sha1>::new_from_slice(&KEY).unwrap();
    mac.update(&(counter as u64).to_be_bytes());
    let d = mac.finalize().into_bytes();
    let o = (d[19] & 0x0f) as usize;
    let n = u32::from_be_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) & 0x7fff_ffff;
    format!("{:06}", n % 1_000_000)
}

// @step account
struct Account { last_step: i64, fails: u32, locked: bool, recovery: HashSet<String> }

fn recovery_hash(code: &str) -> String {
    let clean = code.replace('-', "").to_uppercase();
    Sha256::digest(clean.as_bytes()).iter().map(|b| format!("{:02x}", b)).collect() // @note Recovery codes are random with 80 bits, so a fast hash is enough. A password would need a slow one.
}

fn new_account() -> Account {
    Account { last_step: -1, fails: 0, locked: false, recovery: HashSet::from([recovery_hash("ZK4M-7QP2-VN8T-XH3R")]) } // @note Only hashes are stored. A stolen database does not give working codes.
}
// @end

// @step login
fn same_text(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    let mut diff = (a.len() ^ b.len()) as u8;
    for i in 0..a.len().min(b.len()) {
        diff |= a[i] ^ b[i];
    }
    diff == 0
}

fn second_factor(acct: &mut Account, code: &str, now: i64) -> String {
    if acct.locked {
        return "locked".into(); // @note Checked first: a locked account does not even look at the code, so a guess cannot be confirmed.
    }
    let here = now / 30;
    for step in here - WINDOW..=here + WINDOW {
        if same_text(&hotp(step), code) && step > acct.last_step { // @note A step at or below last_step was used already.
            acct.last_step = step;
            acct.fails = 0;
            return format!("accepted step {step}");
        }
    }
    acct.fails += 1; // @note A wrong code and a replayed code both count as failures.
    if acct.fails >= LIMIT {
        acct.locked = true;
    }
    "refused".into()
}

fn redeem_recovery(acct: &mut Account, code: &str) -> String {
    if acct.recovery.remove(&recovery_hash(code)) { // @note Single use: it is removed the moment it works.
        "accepted".into()
    } else {
        "refused".into()
    }
}
// @end

// @step demo
fn show(label: &str, value: String) {
    println!("{:<26} : {}", label, value);
}

fn main() {
    let typed = hotp(NOW / 30); // what alice reads from her app and types into the fake page
    let mut a = new_account();
    show("relay, 12 s after typing", second_factor(&mut a, &typed, NOW + 12));
    show("alice's own submit", second_factor(&mut a, &typed, NOW + 13)); // @note The attacker used the code first, so alice's genuine attempt is the replay.
    let mut b = new_account();
    show("relay, 45 s after typing", second_factor(&mut b, &typed, NOW + 45));
    let mut c = new_account();
    let mut guesses = 0;
    for g in 0..1_000_000 {
        guesses += 1;
        second_factor(&mut c, &format!("{:06}", g), NOW); // @note The attacker counts up from 000000. A code that matches would be accepted, so the limit has to stop it.
        if c.locked || c.fails == 0 {
            break;
        }
    }
    show("brute force, limit 5", if c.locked { format!("locked after {guesses} guesses") } else { "got in".into() });
    show("chance in those guesses", format!("{} in 1000000", guesses * (2 * WINDOW + 1)));
    show("alice's right code now", second_factor(&mut c, &hotp(NOW / 30), NOW));
    let mut d = new_account();
    show("stored recovery hash", format!("{}...", &d.recovery.iter().next().unwrap()[..16]));
    show("recovery code", redeem_recovery(&mut d, "zk4m-7qp2-vn8t-xh3r"));
    show("recovery code again", redeem_recovery(&mut d, "ZK4M-7QP2-VN8T-XH3R"));
}
// @end
