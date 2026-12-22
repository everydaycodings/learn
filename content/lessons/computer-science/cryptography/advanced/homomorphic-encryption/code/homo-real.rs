use openssl::bn::{BigNum, BigNumContext};
use openssl::hash::MessageDigest;
use openssl::memcmp;
use openssl::pkey::PKey;
use openssl::sign::Signer;

const CHANNEL_KEY: &[u8] = b"key shared by the owner and the server";

struct Key { n: BigNum, n2: BigNum, lam: BigNum, mu: BigNum }

fn gcd(a: &BigNum, b: &BigNum, ctx: &mut BigNumContext) -> BigNum {
    let mut g = BigNum::new().unwrap();
    g.gcd(a, b, ctx).unwrap();
    g
}

fn prime() -> BigNum {
    let mut p = BigNum::new().unwrap();
    p.generate_prime(1024, false, None, None).unwrap(); // @note OpenSSL finds a random 1024-bit prime and checks it. Writing your own prime search is a mistake.
    p
}

// @step keygen
fn keygen(ctx: &mut BigNumContext) -> Key {
    let one = BigNum::from_u32(1).unwrap();
    let (p, q, n) = loop {
        let (p, q) = (prime(), prime());
        let n = &p * &q;
        if p != q && n.num_bits() == 2048 { break (p, q, n); } // @note 2048 bits: about 112 bits of security, the smallest size current guidance accepts.
    };
    let (p1, q1) = (&p - &one, &q - &one);
    let phi = &p1 * &q1;
    assert!(gcd(&n, &phi, ctx) == one);
    let mut lam = BigNum::new().unwrap();
    lam.checked_div(&phi, &gcd(&p1, &q1, ctx), ctx).unwrap();
    let mut mu = BigNum::new().unwrap();
    mu.mod_inverse(&lam, &n, ctx).unwrap();
    let n2 = &n * &n;
    Key { n, n2, lam, mu }
}
// @end

// @step encrypt
fn encrypt(k: &Key, m: &BigNum, ctx: &mut BigNumContext) -> Option<BigNum> {
    if m.is_negative() || m >= &k.n { return None; } // @note A number of n or more would wrap round and decrypt as something else.
    let one = BigNum::from_u32(1).unwrap();
    let mut r = BigNum::new().unwrap();
    loop {
        k.n.rand_range(&mut r).unwrap(); // @note A fresh random r each time, from OpenSSL's secure random source.
        if r != BigNum::new().unwrap() && gcd(&r, &k.n, ctx) == one { break; }
    }
    let mut t = BigNum::new().unwrap();
    t.mod_exp(&r, &k.n, &k.n2, ctx).unwrap();
    let base = &(m * &k.n) + &one;
    let mut c = BigNum::new().unwrap();
    c.mod_mul(&base, &t, &k.n2, ctx).unwrap();
    Some(c)
}
// @end

// @step add
fn add(k: &Key, c1: &BigNum, c2: &BigNum, ctx: &mut BigNumContext) -> BigNum {
    let mut out = BigNum::new().unwrap();
    out.mod_mul(c1, c2, &k.n2, ctx).unwrap();
    out
}
// @end

// @step decrypt
fn decrypt(k: &Key, c: &BigNum, ctx: &mut BigNumContext) -> Option<BigNum> {
    let one = BigNum::from_u32(1).unwrap();
    if c.is_negative() || *c == BigNum::new().unwrap() || c >= &k.n2 || gcd(c, &k.n, ctx) != one { return None; } // @note Zero, or a multiple of p or q, is not a valid ciphertext. Refuse it before doing sums with it.
    let mut x = BigNum::new().unwrap();
    x.mod_exp(c, &k.lam, &k.n2, ctx).unwrap();
    let l = &(&x - &one) / &k.n;
    let mut m = BigNum::new().unwrap();
    m.mod_mul(&l, &k.mu, &k.n, ctx).unwrap();
    Some(m)
}
// @end

// @step tag
fn tag(c: &BigNum) -> Vec<u8> {
    let key = PKey::hmac(CHANNEL_KEY).unwrap();
    let mut s = Signer::new(MessageDigest::sha256(), &key).unwrap(); // @note A MAC over the exact ciphertext. It stops changes in transit; it cannot prove the server added honestly.
    s.update(c.to_dec_str().unwrap().as_bytes()).unwrap();
    s.sign_to_vec().unwrap()
}

fn accept(c: &BigNum, t: &[u8]) -> bool {
    memcmp::eq(&tag(c), t) // @note Constant-time comparison of the two tags.
}
// @end

fn main() {
    let mut ctx = BigNumContext::new().unwrap();
    let ctx = &mut ctx;
    let k = keygen(ctx);
    println!("modulus n: {} bits, ciphertext: at most {} bytes", k.n.num_bits(), (k.n2.num_bits() + 7) / 8);
    let num = |v: u32| BigNum::from_u32(v).unwrap();
    let a = encrypt(&k, &num(123456), ctx).unwrap();
    let b = encrypt(&k, &num(654321), ctx).unwrap();
    let s = add(&k, &a, &b, ctx);
    let t = tag(&s);
    println!("sum decrypts to {}", decrypt(&k, &s, ctx).unwrap());
    let x = encrypt(&k, &num(5), ctx).unwrap();
    let y = encrypt(&k, &num(5), ctx).unwrap();
    println!("same message twice, same ciphertext: {}", x == y);
    let mauled = add(&k, &s, &encrypt(&k, &num(1000), ctx).unwrap(), ctx);
    println!("mauled result without a tag decrypts to {}", decrypt(&k, &mauled, ctx).unwrap());
    println!("mauled result with a tag: {}", if accept(&mauled, &t) { "accepted" } else { "refused" });
    println!("untouched result with a tag: {}", if accept(&s, &t) { "accepted" } else { "refused" });
    let big = &k.n + &num(5);
    println!("message n + 5 refused: {}", if encrypt(&k, &big, ctx).is_none() { "yes" } else { "no" });
    println!("ciphertext 0 refused: {}", if decrypt(&k, &num(0), ctx).is_none() { "yes" } else { "no" });
}
