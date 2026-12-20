// A Schnorr signature from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17), whose generator G = (5, 1) has order 19.
// SHA-256 comes from the sha2 crate (the standard library has none).
use sha2::{Digest, Sha256};

type Point = Option<(i32, i32)>; // @note A point is Some((x, y)). None stands for the point at infinity, the zero of this arithmetic.

const P: i32 = 17; // @note The clock of 17 hours.
const A: i32 = 2; // @note The 2 in the curve's equation.
const N: i32 = 19; // @note The order: 19 hops from G bring you back to zero.
const G: Point = Some((5, 1));

fn md(a: i32, m: i32) -> i32 { ((a % m) + m) % m } // @note Rust keeps the minus sign on a negative remainder, so add m and take it again.

// @step curve
fn inverse(a: i32, m: i32) -> i32 {
    (1..m).find(|x| md(a * x, m) == 1).expect("no inverse") // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
}

fn add(p: Point, q: Point) -> Point {
    let (Some((x1, y1)), Some((x2, y2))) = (p, q) else { return p.or(q) };
    if x1 == x2 && md(y1 + y2, P) == 0 { return None; }
    let slope = if p == q { md((3 * x1 * x1 + A) * inverse(md(2 * y1, P), P), P) } else { md((y2 - y1) * inverse(md(x2 - x1, P), P), P) };
    let x3 = md(slope * slope - x1 - x2, P);
    Some((x3, md(slope * (x1 - x3) - y1, P)))
}

fn multiply(k: i32, p: Point) -> Point {
    let mut result: Point = None;
    for bit in format!("{:b}", k).chars() { // @note Double and add, from the top bit of k. This is the multiplication of the elliptic-curves lesson.
        result = add(result, result);
        if bit == '1' { result = add(result, p); }
    }
    result
}
// @end

// @step challenge
fn fold(digest: &[u8], m: i32) -> i32 {
    digest.iter().fold(0, |acc, &byte| (acc * 256 + byte as i32) % m) // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m. Every language can do this loop.
}

fn challenge(r: (i32, i32), q: (i32, i32), message: &str) -> i32 {
    let mut data = vec![r.0 as u8, r.1 as u8, q.0 as u8, q.1 as u8]; // @note The hash covers three things: the commitment R, the public key Q and the message.
    data.extend_from_slice(message.as_bytes());
    fold(&Sha256::digest(&data), N) // @note The result is a number from 0 to 18: the challenge e.
}
// @end

// @step sign
fn sign(d: i32, message: &str) -> (i32, (i32, i32), i32, i32) {
    let mut seed = vec![d as u8];
    seed.extend_from_slice(message.as_bytes());
    let k = fold(&Sha256::digest(&seed), N - 1) + 1; // @note The nonce k, from 1 to 18. It comes from the key and the message, so the same message always gets the same k. It must never repeat for different messages.
    let r = multiply(k, G).unwrap(); // @note Commit: R = k times G. R can be shown to everyone, because nobody can count the hops back to k.
    let e = challenge(r, multiply(d, G).unwrap(), message); // @note Challenge: a hash nobody can steer, because it needs R, and R is fixed already.
    let s = (k + e * d) % N; // @note Respond: k plus e times the private key, on a clock of 19. Without d, nobody can make this.
    (k, r, e, s)
}
// @end

// @step verify
fn verify(q: (i32, i32), message: &str, r: Point, s: i32) -> bool {
    let Some(r_xy) = r else { return false };
    if !(0..N).contains(&s) { return false; } // @note Refuse a signature that is out of range before computing anything.
    let e = challenge(r_xy, q, message); // @note The verifier recomputes the challenge from what it received. It uses no secret.
    multiply(s, G) == add(r, multiply(e, Some(q))) // @note s times G is (k + e*d) times G, which is R + e times Q. Both sides are points anyone can compute.
}
// @end

fn show(p: Point) -> String {
    match p { None => "infinity".to_string(), Some((x, y)) => format!("({}, {})", x, y) }
}
fn py(b: bool) -> &'static str { if b { "True" } else { "False" } }

fn main() {
    // @step demo
    let d = 9; // @note The private key. Tiny on purpose: the whole group has 19 points.
    let q = multiply(d, G).unwrap();
    let message = "pay Bob 5";
    let (k, r, e, s) = sign(d, message);
    println!("public key  Q = 9G = {}", show(Some(q)));
    println!("nonce       k = {}", k);
    println!("commit      R = kG = {}", show(Some(r)));
    println!("challenge   e = {}", e);
    println!("response    s = {}", s);
    println!("check       sG = {}  R + eQ = {}", show(multiply(s, G)), show(add(Some(r), multiply(e, Some(q)))));
    println!("genuine message : {}", py(verify(q, message, Some(r), s)));
    println!("changed message : {}", py(verify(q, "pay Bob 50", Some(r), s))); // @note One more character gives another challenge, and the equation no longer holds.
    println!("changed s       : {}", py(verify(q, message, Some(r), s + 1)));
    println!("wrong key       : {}", py(verify(multiply(4, G).unwrap(), message, Some(r), s)));
    // @end
}
