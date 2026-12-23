// Email codes and the rest of the checks: a six-digit code with a tries limit, a keyed hash, a send limit and a safe "next" address. The hmac and sha2 crates.
// The standard library has no HMAC or SHA-256. The "random" bytes of the demo are fixed, so every run prints the same text.
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::io::Read;

const TTL: u32 = 600; // a code works for 10 minutes
const TRIES: u32 = 5; // wrong guesses before the code is locked
const SEND_LIMIT: usize = 3; // mails per address in one window
const SEND_WINDOW: u32 = 3600;
const SERVER_KEY: &[u8] = b"magic-demo-key"; // lives in server config, never in the table
const ALICE: &str = "alice@example.com";

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

// @step code
fn make_code(four: [u8; 4]) -> String {
    format!("{:06}", u32::from_be_bytes(four) % 1_000_000) // @note Four random bytes make a number up to about 4.3 billion. Taking it modulo a million leaves a code of six digits. The leftover bias is under 0.0003 percent.
}

fn mac_code(user: &str, code: &str) -> String {
    let mut m = Hmac::<Sha256>::new_from_slice(SERVER_KEY).unwrap();
    m.update(format!("{}|{}", user, code).as_bytes());
    hex(&m.finalize().into_bytes()) // @note A keyed hash (HMAC). A plain hash of a six-digit code would be cracked in under a second from a stolen table. This one needs a key that is not in the table.
}
// @end

struct Row {
    user: String,
    mac: String,
    expires: u32,
    tries: u32,
    used: bool,
}

fn issue(user: &str, four: [u8; 4], now: u32) -> (Row, String) {
    let code = make_code(four);
    (Row { user: user.to_string(), mac: mac_code(user, &code), expires: now + TTL, tries: 0, used: false }, code)
}

// @step check
fn check(row: &mut Row, user: &str, guess: &str, now: u32) -> String {
    if row.user != user {
        return "unknown".into();
    }
    if row.used {
        return "already used".into();
    }
    if now >= row.expires {
        return "expired".into();
    }
    if row.tries >= TRIES {
        return "locked".into(); // @note After five wrong guesses even the right code is refused. Only a new code, with a new count, starts over.
    }
    if same(&row.mac, &mac_code(user, guess)) {
        row.used = true; // @note Single use, as with a link.
        return format!("signed in as {}", user);
    }
    row.tries += 1; // @note Every wrong guess is counted before the answer is given.
    if row.tries >= TRIES { "wrong, locked".into() } else { format!("wrong, {} left", TRIES - row.tries) }
}
// @end

// @step limits
fn allow_send(sent: &mut Vec<u32>, now: u32) -> bool {
    sent.retain(|&t| now - t < SEND_WINDOW); // @note Only sends from the last hour count.
    if sent.len() >= SEND_LIMIT {
        return false;
    }
    sent.push(now);
    true
}

fn safe_next(next: &str) -> &str {
    let b = next.as_bytes();
    if b.is_empty() || b.len() > 200 {
        return "/";
    }
    if b[0] != b'/' || (b.len() > 1 && (b[1] == b'/' || b[1] == b'\\')) {
        return "/"; // @note Only a path on this site: one slash, then not a second slash or a backslash. Browsers read //evil.example and /\evil.example as another site.
    }
    if b.iter().any(|&c| c < 0x20 || c == 0x7f) {
        return "/"; // @note Browsers delete tabs and line breaks inside an address, so /(tab)/evil.example becomes //evil.example. Control characters are refused.
    }
    next
}
// @end

fn line(label: &str, value: impl std::fmt::Display) {
    println!("{:<27}: {}", label, value);
}

fn sha(s: &str) -> String {
    hex(&Sha256::digest(s.as_bytes()))
}

fn main() {
    let mut fresh = [0u8; 4];
    std::fs::File::open("/dev/urandom").unwrap().read_exact(&mut fresh).unwrap();
    line("real code", format!("{} digits, 1000000 possible", make_code(fresh).len()));
    let four = [0x1a, 0x2b, 0x3c, 0x4d];
    let (mut row, code) = issue(ALICE, four, 0);
    line("code", &code);
    line("stored (hmac, first 16)", &row.mac[..16]);
    for g in ["000000", "000001", "000002", "000003", "000004"] {
        line(&format!("guess {}", g), check(&mut row, ALICE, g, 10));
    }
    line("right code, now", check(&mut row, ALICE, &code, 11));
    line("chance in 5 tries", format!("{} in {}", TRIES, 1_000_000));
    let mut r2 = issue(ALICE, four, 20).0;
    line("new code, right", check(&mut r2, ALICE, &code, 21));
    line("same code again", check(&mut r2, ALICE, &code, 22));
    let mut r3 = issue(ALICE, four, 30).0;
    line("code, 10 minutes late", check(&mut r3, ALICE, &code, 630));
    let mut sent = vec![];
    let outs: Vec<&str> = [0, 10, 20, 30].iter().map(|&t| if allow_send(&mut sent, t) { "sent" } else { "refused" }).collect();
    line("sends at 0, 10, 20, 30", outs.join(", "));
    line("send again at 3601", if allow_send(&mut sent, 3601) { "sent" } else { "refused" });
    let cases = [("a path", "/settings"), ("a path with a query", "/a?b=1"), ("another site", "https://evil.example/"), ("two slashes", "//evil.example"), ("slash then backslash", "/\\evil.example"), ("slash, tab, slash", "/\t/evil.example"), ("a line break inside", "/ok\r\nSet-Cookie: x=1"), ("empty", "")];
    for (label, n) in cases {
        line(&format!("next, {}", label), safe_next(n));
    }
    let plain = sha(&format!("{}|{}", ALICE, code));
    let n = (0..1_000_000).find(|i| sha(&format!("{}|{:06}", ALICE, i)) == plain).unwrap();
    line("stolen table, plain hash", format!("code {:06} found after {} guesses", n, n + 1));
    let keyed = (0..1_000_000).filter(|i| sha(&format!("{}|{:06}", ALICE, i)) == row.mac).count();
    line("stolen table, keyed hash", format!("{} matches in 1000000 guesses, no key", keyed));
}
