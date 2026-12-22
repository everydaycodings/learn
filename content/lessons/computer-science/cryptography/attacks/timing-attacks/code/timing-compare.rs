// Compare a secret tag with a guess: the leaky way, the hand-written constant-time way, and the platform's tool. Prints step counts and results, never times.
// Cargo.toml: openssl = "=0.10.83"
use openssl::memcmp;

const SECRET: &[u8] = b"K7QZ";

// @step early-exit
fn early_exit(a: &[u8], b: &[u8]) -> (bool, usize) {
    let mut steps = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        steps += 1;
        if x != y {
            // @note This branch depends on the secret: the loop ends as soon as a byte is wrong, so the work done tells how many leading bytes matched.
            return (false, steps);
        }
    }
    (a.len() == b.len(), steps)
}
// @end

// @step xor-accumulate
fn xor_accumulate(a: &[u8], b: &[u8]) -> (bool, usize) {
    let mut diff = a.len() ^ b.len(); // @note Start from the length difference, so a tag that is a prefix of the other cannot pass.
    let mut steps = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= (x ^ y) as usize; // @note XOR is 0 only when the bytes match. OR keeps any difference. There is no branch on the data and every byte is visited.
        steps += 1;
    }
    (diff == 0, steps)
}
// @end

// @step platform
fn platform_equal(a: &[u8], b: &[u8]) -> bool {
    memcmp::eq(a, b) // @note OpenSSL's tool for exactly this job. It panics when the lengths differ, so check them first.
}
// @end

// @step verify
fn verify(secret: &[u8], guess: &[u8]) -> bool {
    if secret.len() != guess.len() {
        // @note The length of a tag is public (it is fixed by the algorithm), so returning early here leaks nothing new.
        return false;
    }
    platform_equal(secret, guess)
}
// @end

fn yes(v: bool) -> &'static str {
    if v { "yes" } else { "no" }
}

fn line(label: &str, guesses: &[&str], f: impl Fn(&[u8]) -> String) {
    let parts: Vec<String> = guesses.iter().map(|g| format!("{}={}", g, f(g.as_bytes()))).collect();
    println!("{:<22}: {}", label, parts.join(" "));
}

fn main() {
    let g = ["A7QZ", "KXQZ", "K7XZ", "K7QX", "K7QZ"];
    line("early-exit steps", &g, |x| early_exit(SECRET, x).1.to_string());
    line("xor-accumulate steps", &g, |x| xor_accumulate(SECRET, x).1.to_string());
    line("xor-accumulate result", &g, |x| yes(xor_accumulate(SECRET, x).0).to_string());
    line("platform result", &g, |x| yes(platform_equal(SECRET, x)).to_string());
    line("verify, other lengths", &["K7Q", "K7QZ0", "K7QZ"], |x| yes(verify(SECRET, x)).to_string());
}
