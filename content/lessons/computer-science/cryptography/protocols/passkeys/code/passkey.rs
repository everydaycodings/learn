// A small passkey-style login with Ed25519 and the ed25519-dalek and sha2 crates (the standard library has neither).
// The seeds are the private keys of RFC 8032 section 7.1, tests 1 and 2, so the public keys can be checked against the RFC. Real keys are made inside the device from a random generator.
// This is the idea in about sixty lines, not the WebAuthn byte format. The webauthn listing does the real format.
use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const ORIGINS: [&str; 1] = ["https://shop.example"]; // the origins the server accepts: scheme, host and port, exact

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn from_seed(h: &str) -> SigningKey {
    SigningKey::from_bytes(&unhex(h).try_into().unwrap())
}

// @step challenge
struct Server {
    issued: HashMap<Vec<u8>, u32>, // challenge -> expiry time
    count: u32,
    accounts: HashMap<&'static str, VerifyingKey>, // @note The server stores only the public key. Nothing in this table can sign.
}

impl Server {
    fn issue(&mut self, now: u32) -> Vec<u8> {
        self.count += 1;
        let c = Sha256::digest(format!("challenge {}", self.count)).to_vec(); // @note Fixed so every language prints the same. A real server uses 32 bytes from a secure random generator.
        self.issued.insert(c.clone(), now + 120); // @note Each challenge is stored with an expiry time. Taking it out of the map when it is used makes it single use.
        c
    }
// @end

    // @step server
    fn check(&mut self, user: &str, origin: &str, challenge: &[u8], signature: &[u8], now: u32) -> &'static str {
        let Some(expires) = self.issued.remove(challenge) else { // @note remove takes the challenge out whatever happens next, so a failed try cannot be repeated with the same one.
            return "rejected: unknown or used challenge";
        };
        if now >= expires {
            return "rejected: challenge expired";
        }
        if !ORIGINS.contains(&origin) { // @note An exact match against a list, never starts_with or contains.
            return "rejected: origin not allowed";
        }
        let message = signed_message("shop.example", origin, challenge); // @note The server rebuilds the message from its own site ID, the origin it received and the challenge it issued.
        match Signature::from_slice(signature) {
            Ok(sig) if self.accounts[user].verify(&message, &sig).is_ok() => "accepted",
            _ => "rejected: bad signature",
        }
    }
    // @end
}

// @step browser
fn browser_allows(origin: &str, rp_id: &str) -> bool { // @note The browser, not the website, decides this. A page may only ask for its own domain, or a parent of it.
    let host = origin.strip_prefix("https://").unwrap_or(origin);
    host == rp_id || host.ends_with(&format!(".{}", rp_id))
}

fn signed_message(rp_id: &str, origin: &str, challenge: &[u8]) -> Vec<u8> {
    [format!("{}|{}|", rp_id, origin).as_bytes(), challenge].concat() // @note The origin is part of what is signed. The browser writes it, so the website cannot choose it.
}
// @end

// @step device
fn device_sign(device: &HashMap<&str, &SigningKey>, origin: &str, rp_id: &str, challenge: &[u8]) -> Result<Vec<u8>, String> {
    if !browser_allows(origin, rp_id) {
        return Err(format!("browser refuses: {} does not fit {}", rp_id, origin));
    }
    match device.get(rp_id) {
        Some(key) => Ok(key.sign(&signed_message(rp_id, origin, challenge)).to_bytes().to_vec()),
        None => Err(format!("device: no passkey for {}", rp_id)),
    }
}
// @end

fn show(name: &str, text: &str) {
    println!("{:<17}: {}", name, text);
}

fn main() {
    // @step key
    let alice = from_seed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
    let mallory = from_seed("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb");
    let device: HashMap<&str, &SigningKey> = HashMap::from([("shop.example", &alice)]); // @note The device keeps one key per site ID, and finds it by that ID alone. It has no key for sh0p.example, so it cannot sign for it.
    println!("alice public     : {}", hex(alice.verifying_key().as_bytes()));
    // @end
    let mut server = Server { issued: HashMap::new(), count: 0, accounts: HashMap::from([("alice", alice.verifying_key())]) };
    // @step cases
    let shop = "https://shop.example";
    let c = server.issue(0);
    let sig = device_sign(&device, shop, "shop.example", &c).unwrap();
    show("genuine login", server.check("alice", shop, &c, &sig, 1));
    show("signature", &hex(&sig));
    show("replayed login", server.check("alice", shop, &c, &sig, 2));
    let c = server.issue(0);
    show("lookalike page", &device_sign(&device, "https://sh0p.example", "sh0p.example", &c).unwrap_err());
    let c = server.issue(0);
    show("lookalike as shop", &device_sign(&device, "https://sh0p.example", "shop.example", &c).unwrap_err());
    let c = server.issue(0);
    let fake = alice.sign(&signed_message("shop.example", "https://sh0p.example", &c)).to_bytes();
    show("origin rewritten", server.check("alice", shop, &c, &fake, 1));
    let c = server.issue(0);
    let other = mallory.sign(&signed_message("shop.example", shop, &c)).to_bytes();
    show("other user's key", server.check("alice", shop, &c, &other, 1));
    let c = server.issue(0);
    let late = device_sign(&device, shop, "shop.example", &c).unwrap();
    show("answered late", server.check("alice", shop, &c, &late, 121));
    // @end
}
