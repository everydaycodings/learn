// Password reset: a random single-use token, stored only as a hash, with a short life, and the same reply whether or not the email exists.
// The token is 32 random bytes, so a fast hash is enough to store it: there is nothing to guess offline.
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3", getrandom = "=0.2.15"
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

const TTL: u64 = 900; // @note Fifteen minutes, our choice. OWASP says "an appropriate period" and gives no number.
const SAME_REPLY: &str = "if that address has an account, we sent a link";

fn sha256_hex(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

struct User { password: String, sessions: HashSet<String> }
struct Reset { email: String, expires: u64, used: bool }
struct Server {
    users: HashMap<String, User>,
    resets: HashMap<String, Reset>, // token hash -> reset
    outbox: Vec<(String, String)>,
}

impl Server {
    // @step request
    fn request_reset(&mut self, email: &str, now: u64) -> &'static str {
        if self.users.contains_key(email) {
            let mut b = [0u8; 32]; // @note 32 bytes from the operating system's secure random source: 256 bits, impossible to guess.
            getrandom::getrandom(&mut b).unwrap();
            let token = hex::encode(b);
            self.resets.insert(sha256_hex(&token), Reset { email: email.to_string(), expires: now + TTL, used: false }); // @note The database keeps only the hash. A leaked table gives nobody a working link.
            self.outbox.push((email.to_string(), token)); // @note The token leaves the server once, inside the email. In production this goes to a queue, so an unknown address takes the same time.
        }
        SAME_REPLY // @note The same words for a real and an invented address.
    }
    // @end

    // @step redeem
    fn redeem_reset(&mut self, token: &str, new_password: &str, now: u64) -> String {
        let Some(r) = self.resets.get_mut(&sha256_hex(token)) else { return "wrong token".into() }; // @note Look the token up by its hash. The lookup key is a hash, so how long it takes teaches an attacker nothing. An unknown token and a guessed one look the same.
        if r.used { return "used".into(); } // @note One use. A second try with the same link fails.
        if now > r.expires { return "expired".into(); }
        if new_password.chars().count() < 15 { return "too short, token kept".into(); } // @note The usual sign-up rules apply. A refusal does not spend the token.
        r.used = true;
        let u = self.users.get_mut(&r.email).unwrap();
        u.password = "new-record".into(); // @note The new password is hashed as at sign-up. Here it is a stand-in.
        let cleared = u.sessions.len();
        u.sessions.clear(); // @note Anyone who was signed in, including a thief, is signed out.
        format!("ok, sessions cleared: {}", cleared)
    }
    // @end
}

fn main() {
    let mut s = Server { users: HashMap::new(), resets: HashMap::new(), outbox: vec![] };
    s.users.insert("alice@example.com".into(), User { password: "old-record".into(), sessions: HashSet::from(["s1".to_string()]) }); // @note The sign-in lesson's record, and one open session.
    println!("request alice@example.com: {}", s.request_reset("alice@example.com", 0));
    println!("request nobody@example.com: {}", s.request_reset("nobody@example.com", 0));
    let token = s.outbox[0].1.clone();
    println!("emails sent: {}", s.outbox.len());
    let stored = s.resets.keys().next().unwrap();
    println!("token: {} hex characters, database stores a hash: {} hex characters, equal: {}", token.len(), stored.len(), if s.resets.contains_key(&token) { "True" } else { "False" });
    println!("wrong token: {}", s.redeem_reset(&"0".repeat(64), "violet-teapot-marsh-47", 60));
    println!("weak new password: {}", s.redeem_reset(&token, "short", 120));
    println!("good password after 5 minutes: {}", s.redeem_reset(&token, "violet-teapot-marsh-47", 300));
    println!("the same link again: {}", s.redeem_reset(&token, "violet-teapot-marsh-47", 301));
    s.request_reset("alice@example.com", 1000);
    let second = s.outbox[1].1.clone();
    println!("a new link after 16 minutes: {}", s.redeem_reset(&second, "violet-teapot-marsh-47", 1000 + 960));
    let _ = &s.users["alice@example.com"].password;
}
