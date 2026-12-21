// Fingerprints: one mark per recipient, a trace of a leak, and a signed label.
// Needs the ed25519-dalek and sha2 crates (the standard library has neither).
use ed25519_dalek::{Signer, SigningKey, Verifier};
use sha2::{Digest, Sha256};

const W: usize = 48;
const H: usize = 32;
const MASTER: u32 = 20261222;
const STRENGTH: i32 = 4;
const ALPHA: f64 = 1e-6;
const RECIPIENTS: usize = 8;
const SEED: &str = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"; // RFC 8032 test seed. A real signing key is random and secret.

fn clamp(v: i32) -> i32 { v.clamp(0, 255) }

fn make_picture() -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H as i32 {
        for x in 0..W as i32 {
            s = s.wrapping_mul(1664525).wrapping_add(1013904223);
            let n = ((s >> 24) & 3) as i32;
            let (mut r, mut g, mut b) = (70 + 3 * y, 120 + 2 * y, 200 + y);
            if (x - 36).pow(2) + (y - 8).pow(2) <= 25 {
                (r, g, b) = (240, 200, 70);
            }
            let tri = ((x * 2) % 16 - 8).abs();
            if y >= 20 + (tri >> 1) {
                (r, g, b) = (50 + 2 * y - 40, 120 + (tri << 2), 60);
            }
            px.push((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8);
        }
    }
    px
}

fn mix32(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x85ebca6b);
    x = (x ^ (x >> 13)).wrapping_mul(0xc2b2ae35);
    x ^ (x >> 16)
}

fn sign(key: u32, i: usize) -> i32 {
    if mix32(key.wrapping_add((i as u32).wrapping_mul(0x9e3779b9))) >> 31 == 1 { 1 } else { -1 }
}

fn embed(px: &[i32], key: u32, strength: i32) -> Vec<i32> {
    px.iter().enumerate().map(|(i, &v)| clamp(v + strength * sign(key, i))).collect()
}

fn z_score(px: &[i32], key: u32) -> f64 {
    let (mut s, mut q) = (0i64, 0i64);
    for y in 1..H - 1 {
        for x in 1..W - 1 {
            let i = y * W + x;
            let v = (4 * px[i] - px[i - 1] - px[i + 1] - px[i - W] - px[i + W]) as i64;
            s += v * sign(key, i) as i64;
            q += v * v;
        }
    }
    s as f64 / (q as f64).sqrt()
}

fn tail(z: f64) -> f64 {
    let mut t = z;
    for k in (1..=60).rev() {
        t = z + k as f64 / t;
    }
    (-z * z / 2.0).exp() / (2.0 * std::f64::consts::PI).sqrt() / t
}

fn threshold(alpha: f64) -> f64 {
    let (mut lo, mut hi) = (3.0, 40.0);
    for _ in 0..60 {
        let mid = (lo + hi) / 2.0;
        if tail(mid) > alpha { lo = mid } else { hi = mid }
    }
    (lo + hi) / 2.0
}

// @step copies
fn recipient_key(id: usize) -> u32 {
    mix32(MASTER.wrapping_add((id as u32 + 1).wrapping_mul(0x9e3779b1))) // @note One key per recipient, made from the master secret and the recipient's number. Nobody can make another recipient's key without the master.
}
// @end

// @step trace
fn trace(px: &[i32], limit: f64) -> (Vec<f64>, Vec<usize>) {
    let z: Vec<f64> = (0..RECIPIENTS).map(|id| z_score(px, recipient_key(id))).collect(); // @note Test the leaked picture against every recipient's pattern.
    let accused = (0..RECIPIENTS).filter(|&id| z[id] > limit).collect(); // @note Accuse only those above the limit. The highest score alone proves nothing.
    (z, accused)
}
// @end

fn brighten(px: &[i32], d: i32) -> Vec<i32> { px.iter().map(|&v| clamp(v + d)).collect() }

fn noise(px: &[i32], amp: u32) -> Vec<i32> {
    px.iter().enumerate().map(|(i, &v)| clamp(v + (mix32(99u32.wrapping_add((i as u32).wrapping_mul(0x9e3779b9))) % (2 * amp + 1)) as i32 - amp as i32)).collect()
}

fn average(pics: &[&Vec<i32>]) -> Vec<i32> {
    let n = pics.len() as i32;
    (0..pics[0].len()).map(|i| (2 * pics.iter().map(|p| p[i]).sum::<i32>() + n) / (2 * n)).collect() // @note The colluders' attack: average their copies, so each pattern is left at about 1 / (number of colluders) of its strength.
}

fn list(a: &[usize]) -> String { format!("[{}]", a.iter().map(|v| v.to_string()).collect::<Vec<_>>().join(", ")) }

fn line(z: &[f64], ids: &[usize]) -> String { ids.iter().map(|&id| format!("{}:{:.2}", id, z[id])).collect::<Vec<_>>().join(" ") }

// @step label
fn label_for(px: &[i32]) -> Vec<u8> {
    let raw: Vec<u8> = px.iter().map(|&v| v as u8).collect();
    let hash: String = Sha256::digest(&raw).iter().map(|b| format!("{:02x}", b)).collect();
    format!("{{\"creator\":\"Hill Studio\",\"picture_sha256\":\"{}\"}}", hash).into_bytes() // @note The label says who made the picture and holds a SHA-256 hash of every grey value.
}

fn label_ok(public: &ed25519_dalek::VerifyingKey, px: &[i32], label: &[u8], signature: &ed25519_dalek::Signature) -> bool {
    public.verify(label, signature).is_ok() // @note First check: the label is the one the signer signed.
        && label == label_for(px).as_slice() // @note Second check: the label belongs to this picture. A single grey value changed makes the hash differ.
}
// @end

fn verdict(ok: bool) -> &'static str { if ok { "accepted" } else { "rejected" } }

fn main() {
    let picture = make_picture();
    let copies: Vec<Vec<i32>> = (0..RECIPIENTS).map(|id| embed(&picture, recipient_key(id), STRENGTH)).collect();
    let limit = threshold(ALPHA / RECIPIENTS as f64);
    let all: Vec<usize> = (0..RECIPIENTS).collect();
    println!("copies          : {} recipients, strength {}, one pattern each", RECIPIENTS, STRENGTH);
    let (z, accused) = trace(&noise(&brighten(&copies[5], 20), 8), limit);
    println!("leaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added");
    println!("scores          : {}", line(&z, &all));
    println!("limit           : z above {:.2}", limit);
    println!("accused         : {}", list(&accused));
    for who in [vec![2usize, 6], vec![2, 5, 6]] {
        let pics: Vec<&Vec<i32>> = who.iter().map(|&id| &copies[id]).collect();
        let (z, accused) = trace(&average(&pics), limit);
        let name = format!("{} average", who.iter().map(|v| v.to_string()).collect::<Vec<_>>().join(", "));
        println!("{:<16}: accused {}, scores {}", name, list(&accused), line(&z, &who));
    }

    let seed: Vec<u8> = (0..32).map(|i| u8::from_str_radix(&SEED[2 * i..2 * i + 2], 16).unwrap()).collect();
    let private = SigningKey::from_bytes(seed.as_slice().try_into().unwrap()); // @note The seed is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
    let public = private.verifying_key();
    let label = label_for(&copies[5]);
    let signature = private.sign(&label); // @note The signature covers the label exactly. Change one character of it and the check fails.
    println!("label           : {}", String::from_utf8(label.clone()).unwrap());
    println!("signature       : {}", signature.to_bytes().iter().map(|b| format!("{:02x}", b)).collect::<String>());
    println!("{:<16}: {}", "label as sent", verdict(label_ok(&public, &copies[5], &label, &signature)));
    let bright = brighten(&copies[5], 1);
    let (z, accused) = trace(&bright, limit);
    println!("{:<16}: label {}, mark still names {} (z {:.2})", "brightened by 1", verdict(label_ok(&public, &bright, &label, &signature)), list(&accused), z[5]);
    let (z, accused) = trace(&copies[5], limit);
    println!("{:<16}: nothing to check, mark still names {} (z {:.2})", "label cut off", list(&accused), z[5]);
}
