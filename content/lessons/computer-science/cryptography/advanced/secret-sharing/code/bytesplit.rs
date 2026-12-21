// Shamir's secret sharing byte by byte over GF(256), splitting a 32-byte key, with checks that catch a wrong share.
// The sha2 and getrandom crates. Real splits use getrandom (the operating system). test_random is labelled test numbers, so the output is fixed.
use sha2::{Digest, Sha256};
use std::collections::HashMap;

#[derive(Clone, PartialEq)]
struct Share {
    k: u8,
    x: u8,
    y: Vec<u8>,
}

// @step field
fn gf_mul(mut a: u8, mut b: u8) -> u8 {
    let mut r = 0;
    for _ in 0..8 {
        if b & 1 == 1 {
            r ^= a; // @note Adding in this field is XOR, so adding a shifted copy of a is an XOR.
        }
        let top = a & 0x80;
        a <<= 1;
        if top != 0 {
            a ^= 0x1b; // @note The top bit fell off: reduce by x^8 + x^4 + x^3 + x + 1, the same field as AES.
        }
        b >>= 1;
    }
    r
}

fn gf_inv(a: u8) -> Result<u8, &'static str> {
    if a == 0 {
        return Err("zero has no inverse");
    }
    let (mut r, mut b) = (1, a);
    for e in [0, 1, 1, 1, 1, 1, 1, 1] {
        // @note 254 is 11111110 in binary, read from the right: square and multiply gives a^254, and a^255 = 1 for every nonzero a.
        if e == 1 {
            r = gf_mul(r, b);
        }
        b = gf_mul(b, b);
    }
    Ok(r)
}

fn evaluate(coefs: &[u8], x: u8) -> u8 {
    coefs.iter().rev().fold(0, |y, &c| gf_mul(y, x) ^ c)
}
// @end

// @step split
fn split(secret: &[u8], k: usize, n: usize, random: &mut dyn FnMut(usize) -> Vec<u8>) -> Result<Vec<Share>, &'static str> {
    if secret.is_empty() {
        return Err("empty secret");
    }
    if k < 2 {
        return Err("threshold below 2");
    }
    if k > n {
        return Err("threshold above shares");
    }
    if n > 255 {
        return Err("more than 255 shares");
    }
    let coefs: Vec<Vec<u8>> = (0..k - 1).map(|_| random(secret.len())).collect(); // @note One fresh random byte per secret byte for each power of x. Zero is allowed: forcing a nonzero top coefficient would rule out one possible secret.
    Ok((1..=n as u8)
        .map(|x| {
            // @note Every byte of the key gets its own polynomial. Share x holds each polynomial's value at x.
            let y = secret.iter().enumerate().map(|(b, &s)| {
                let poly: Vec<u8> = std::iter::once(s).chain(coefs.iter().map(|c| c[b])).collect();
                evaluate(&poly, x)
            });
            Share { k: k as u8, x, y: y.collect() }
        })
        .collect())
}
// @end

// @step combine
fn combine(shares: &[Share]) -> Result<Vec<u8>, &'static str> {
    if shares.is_empty() {
        return Err("no shares");
    }
    let (k, size) = (shares[0].k, shares[0].y.len());
    if shares.len() < k as usize {
        return Err("too few shares");
    }
    if shares.iter().any(|s| s.k != k) {
        return Err("shares disagree about the threshold");
    }
    if size == 0 || shares.iter().any(|s| s.y.len() != size) {
        return Err("shares differ in length");
    }
    if shares.iter().any(|s| s.x == 0) {
        return Err("x is zero");
    }
    for (i, a) in shares.iter().enumerate() {
        if shares[..i].iter().any(|b| b.x == a.x) {
            return Err("duplicate x");
        }
    }
    let mut weights = vec![];
    for (i, si) in shares.iter().enumerate() {
        let (mut num, mut den) = (1, 1);
        for (j, sj) in shares.iter().enumerate() {
            if i != j {
                num = gf_mul(num, sj.x);
                den = gf_mul(den, sj.x ^ si.x); // @note Subtracting is XOR in this field, so x_j - x_i is x_j ^ x_i.
            }
        }
        weights.push(gf_mul(num, gf_inv(den)?)); // @note The same weights as the prime version, now with GF(256) arithmetic.
    }
    Ok((0..size).map(|b| shares.iter().zip(&weights).fold(0, |acc, (s, &w)| acc ^ gf_mul(s.y[b], w))).collect())
}
// @end

// @step check
fn hash(parts: &[&[u8]]) -> String {
    let mut h = Sha256::new();
    for p in parts {
        h.update(p);
    }
    hex(&h.finalize())
}

fn commit(s: &Share) -> String {
    hash(&[b"share", &[s.k, s.x], &s.y]) // @note A public hash of one share. It names the threshold and the position, so a share cannot be moved.
}

fn key_check(key: &[u8]) -> String {
    hash(&[b"key", key]) // @note A hash of the rebuilt key. Safe to publish only because the key is 32 random bytes: nobody can search for it.
}

fn first_bad(shares: &[Share], commits: &HashMap<u8, String>) -> u8 {
    // @note Compare each share with the commitment published for its position.
    shares.iter().find(|s| commits[&s.x] != commit(s)).map_or(0, |s| s.x)
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|v| format!("{v:02x}")).collect()
}

fn attempt<T: ToString>(r: Result<T, &'static str>) -> String {
    r.map_or_else(|e| format!("refused ({e})"), |v| v.to_string())
}

fn groups_of(items: &[Share], k: usize) -> Vec<Vec<Share>> {
    if k == 0 {
        return vec![vec![]];
    }
    let mut out = vec![];
    for i in 0..items.len() {
        for mut rest in groups_of(&items[i + 1..], k - 1) {
            rest.insert(0, items[i].clone());
            out.push(rest);
        }
    }
    out
}

// TEST ONLY and not random: 29, 102, 175 ... so every language prints the same shares
fn test_random() -> impl FnMut(usize) -> Vec<u8> {
    let mut used = 0usize;
    move |n| {
        (0..n)
            .map(|_| {
                used += 1;
                ((used - 1) * 73 + 29) as u8
            })
            .collect()
    }
}

fn os_random(n: usize) -> Vec<u8> {
    let mut b = vec![0u8; n];
    getrandom::getrandom(&mut b).unwrap();
    b
}

// @step demo
fn main() {
    let key: Vec<u8> = (0..32).map(|i| (i * 37 + 11) as u8).collect(); // a labelled test key, not a real one
    let shares = split(&key, 3, 5, &mut test_random()).unwrap();
    let commits: HashMap<u8, String> = shares.iter().map(|s| (s.x, commit(s))).collect();
    println!("key (test only)  : {}", hex(&key));
    for s in &shares {
        println!("share {}          : {}{}", s.x, hex(&[s.k, s.x]), hex(&s.y));
    }
    for s in &shares {
        println!("commitment {}     : {}...", s.x, &commits[&s.x][..16]);
    }
    println!("key check        : {}...", &key_check(&key)[..16]);
    for pick in [[0, 2, 4], [1, 3, 4]] {
        let got = combine(&pick.map(|i| shares[i].clone())).unwrap();
        let verdict = if key_check(&got) == key_check(&key) { "ok" } else { "FAILED" };
        println!("shares {} {} {}     : rebuilt, key check {verdict}", pick[0] + 1, pick[1] + 1, pick[2] + 1);
    }
    let good = groups_of(&shares, 3).iter().filter(|g| combine(g).unwrap() == key).count();
    println!("all 10 groups    : {good} of 10 rebuild the key");
    println!("two shares       : {}", attempt(combine(&shares[..2]).map(|v| hex(&v))));
    let mut bent = shares.clone();
    bent[3].y[7] ^= 1;
    println!("share 4 changed  : share {} does not match its commitment", first_bad(&bent, &commits));
    let rebuilt = combine(&[bent[3].clone(), shares[0].clone(), shares[1].clone()]).unwrap();
    println!("  no commitments : {}", if key_check(&rebuilt) != key_check(&key) { "key check fails" } else { "key check passes" });
    println!("empty key        : {}", attempt(split(&[], 3, 5, &mut test_random()).map(|_| 0)));
    println!("threshold 6 of 5 : {}", attempt(split(&key, 6, 5, &mut test_random()).map(|_| 0)));
    println!("threshold 1      : {}", attempt(split(&key, 1, 5, &mut test_random()).map(|_| 0)));
    println!("duplicate x      : {}", attempt(combine(&[shares[0].clone(), shares[1].clone(), shares[1].clone()]).map(|v| hex(&v))));
    println!("x = 0            : {}", attempt(combine(&[shares[0].clone(), shares[1].clone(), Share { k: 3, x: 0, y: key.clone() }]).map(|v| hex(&v))));
    println!("two lengths      : {}", attempt(combine(&[shares[0].clone(), shares[1].clone(), Share { k: 3, x: 3, y: key[..5].to_vec() }]).map(|v| hex(&v))));
    let fresh = split(&key, 3, 5, &mut os_random).unwrap();
    let again = split(&key, 3, 5, &mut os_random).unwrap();
    let yes = |b: bool| if b { "yes" } else { "no" };
    println!("random split     : rebuilt {} | same shares as above: {} | two splits equal: {}", yes(combine(&fresh[1..4]).unwrap() == key), yes(fresh == shares), yes(fresh == again));
}
// @end
