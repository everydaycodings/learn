// A salted hash, a record that carries its salt, and the attack a salt stops.
// SHA-256 stands in for "a hash" so every step stays visible. It is NOT a password hash: see saltstore.
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3", getrandom = "=0.2.15"
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const USERS: [(&str, &str, &str); 4] = [ // four invented users; the salts are fixed so every run prints the same lines
    ("alice", "hunter2", "5b1e0c7a9d3f42e8a6c1b07d94e2f358"),
    ("bob", "hunter2", "c04a7e19b2d85f63e1a9047bd3c6285f"),
    ("carol", "2580", "7d93f1a5c80e264b9a1d5e7f30c2b846"),
    ("dave", "dragon", "e8216bd0a47c93f5128e6a0db95c7f31"),
];

// @step hash
fn salted_hash(salt: &[u8], password: &str) -> String {
    let mut h = Sha256::new();
    h.update(salt); // @note The salt goes in front, then the password. An empty salt gives the plain, unsalted hash.
    h.update(password.as_bytes());
    hex::encode(h.finalize())
}

#[allow(dead_code)]
fn new_salt() -> [u8; 16] {
    let mut s = [0u8; 16]; // @note A real site draws 16 fresh random bytes for every user. The demo users above use fixed salts so the output repeats.
    getrandom::getrandom(&mut s).unwrap();
    s
}
// @end

// @step record
fn make_record(salt: &[u8], password: &str) -> String {
    format!("$s256${}${}", hex::encode(salt), salted_hash(salt, password)) // @note The salt is stored right beside the hash. It is not a secret.
}
// @end

// @step verify
fn verify(record: &str, password: &str) -> bool {
    let p: Vec<&str> = record.split('$').collect(); // @note The record starts with $, so the first piece is empty. Then come the name, the salt and the hash.
    let got = salted_hash(&hex::decode(p[2]).unwrap(), password); // @note Use the salt from the record, never a global one.
    let diff = got.bytes().zip(p[3].bytes()).fold(got.len() ^ p[3].len(), |d, (a, b)| d | (a ^ b) as usize); // @note Compare every byte and combine, so the time does not show where they differ.
    p[1] == "s256" && diff == 0
}
// @end

fn yes(b: bool) -> &'static str {
    if b { "True" } else { "False" }
}

fn hash_of(record: &str) -> &str {
    record.split('$').nth(3).unwrap()
}

fn main() {
    let records: Vec<String> = USERS.iter().map(|u| make_record(&hex::decode(u.2).unwrap(), u.1)).collect();
    let plain: Vec<String> = USERS.iter().map(|u| salted_hash(&[], u.1)).collect(); // what a table would hold with no salt at all
    println!("alice {}", records[0]);
    println!("bob   {}", records[1]);
    println!("unsalted: alice and bob have equal hashes: {}", yes(plain[0] == plain[1]));
    println!("salted: alice and bob have equal hashes: {}", yes(hash_of(&records[0]) == hash_of(&records[1])));
    println!("verify alice hunter2: {}", yes(verify(&records[0], "hunter2")));
    println!("verify alice hunter3: {}", yes(verify(&records[0], "hunter3")));

    // @step attack
    let mut guesses: Vec<String> = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
        "master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars"]
        .iter().map(|s| s.to_string()).collect();
    guesses.extend((0..10000).map(|n| format!("{:04}", n))); // @note 24 common passwords, then every four-digit PIN: 10024 guesses.

    let table: HashMap<String, &String> = guesses.iter().map(|g| (salted_hash(&[], g), g)).collect(); // @note Done once, before any theft: every guess hashed, kept as hash -> password.
    println!("unsalted: table of {} hashes cracks {} of 4", guesses.len(), plain.iter().filter(|h| table.contains_key(*h)).count()); // @note One lookup per stolen hash. No hashing at all.
    println!("salted: same table cracks {} of 4", records.iter().filter(|r| table.contains_key(hash_of(r))).count()); // @note A salted hash is in nobody's table.

    let (mut hashes, mut cracked) = (0, 0);
    for (i, u) in USERS.iter().enumerate() { // @note The attacker must start over for each user, because each has a different salt.
        let salt = hex::decode(u.2).unwrap();
        for g in &guesses {
            hashes += 1;
            if salted_hash(&salt, g) == hash_of(&records[i]) {
                cracked += 1; // @note We keep going after a hit so the count is a full pass over the guess list, the worst case.
            }
        }
    }
    println!("salted: one table per user, {} hashes in all, cracks {} of 4", hashes, cracked);
    // @end
}
