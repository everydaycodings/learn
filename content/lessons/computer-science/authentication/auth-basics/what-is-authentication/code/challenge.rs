// Challenge-response login with HMAC-SHA-256: alice proves she knows a secret without sending it, and a copy of her answer is refused.
use hmac::{Hmac, Mac};
use sha2::Sha256;

const SITE: &str = "example.com";
const SECRET: &str = "lantern-5e7b"; // shared by alice and the server; in real life it comes from a secrets store

// @step respond
fn respond(key: &str, user: &str, nonce: &str) -> String {
    let text = format!("{SITE}|{user}|{nonce}"); // @note The answer covers the site, the user and the nonce, so it cannot be reused for another site, user or login.
    let mut mac = Hmac::<Sha256>::new_from_slice(key.as_bytes()).unwrap();
    mac.update(text.as_bytes());
    hex::encode(mac.finalize().into_bytes()) // @note A keyed fingerprint of that text. Only someone with the secret can make it, and the secret itself is never sent.
}
// @end

struct Server { issued: Vec<&'static str>, used: Vec<String> } // nonces handed out, and nonces spent

// @step verify
impl Server {
    fn verify(&mut self, user: &str, nonce: &str, response: &str) -> &'static str {
        if !self.issued.contains(&nonce) {
            return "unknown challenge"; // @note A nonce the server never issued: nothing to check against.
        }
        if self.used.iter().any(|u| u == nonce) {
            return "already used"; // @note Each challenge works once. A copied answer arrives with a nonce that is already spent.
        }
        self.used.push(nonce.to_string()); // @note Spend it before comparing, so a wrong answer also uses up the challenge.
        let mut mac = Hmac::<Sha256>::new_from_slice(SECRET.as_bytes()).unwrap(); // @note The server makes the answer itself from the secret it holds.
        mac.update(format!("{SITE}|{user}|{nonce}").as_bytes());
        match hex::decode(response) {
            Ok(got) if mac.verify_slice(&got).is_ok() => "accepted", // @note verify_slice compares in constant time, so timing leaks nothing.
            _ => "bad response",
        }
    }
}
// @end

fn main() {
    let mut s = Server { issued: vec!["n-7f3a9c", "n-2d81e4"], used: vec![] };
    // @step demo
    println!("challenge text     : {SITE}|alice|n-7f3a9c");
    let answer = respond(SECRET, "alice", "n-7f3a9c");
    println!("response           : {answer}");
    println!("first login        : {}", s.verify("alice", "n-7f3a9c", &answer));
    println!("same answer again  : {}", s.verify("alice", "n-7f3a9c", &answer)); // @note An attacker who copied the answer from the network gets refused.
    println!("answer 1 on nonce 2: {}", s.verify("alice", "n-2d81e4", &answer)); // @note The answer fits only the nonce it was made for.
    println!("never issued       : {}", s.verify("alice", "n-c05b17", &respond(SECRET, "alice", "n-c05b17")));
    // @end
}
