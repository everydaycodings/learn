// A non-interactive Schnorr proof of knowing a secret, in the 2048-bit group of RFC 3526 (group 14). Uses the openssl crate for big numbers, SHA-256 and random numbers.
// The challenge is made as RFC 8235 section 2.3 says: SHA-256 over g, t, y and the message, each with its length in front as 4 bytes.
// Cargo.toml: openssl = "=0.10.83"
use openssl::bn::{BigNum, BigNumContext};
use openssl::hash::{hash, MessageDigest};

// @step group
const P_HEX: [&str; 11] = [
    "FFFFFFFF FFFFFFFF C90FDAA2 2168C234 C4C6628B 80DC1CD1 ",
    "29024E08 8A67CC74 020BBEA6 3B139B22 514A0879 8E3404DD ",
    "EF9519B3 CD3A431B 302B0A6D F25F1437 4FE1356D 6D51C245 ",
    "E485B576 625E7EC6 F44C42E9 A637ED6B 0BFF5CB6 F406B7ED ",
    "EE386BFB 5A899FA5 AE9F2411 7C4B1FE6 49286651 ECE45B3D ",
    "C2007CB8 A163BF05 98DA4836 1C55D39A 69163FA8 FD24CF5F ",
    "83655D23 DCA3AD96 1C62F356 208552BB 9ED52907 7096966D ",
    "670C354E 4ABC9804 F1746C08 CA18217C 32905E46 2E36CE3B ",
    "E39E772C 180E8603 9B2783A2 EC07A28F B5C55DF0 6F4C52C9 ",
    "DE2BCBF6 95581718 3995497C EA956AE5 15D22618 98FA0510 ",
    "15728E5A 8AACAA68 FFFFFFFF FFFFFFFF",
]; // @note RFC 3526 section 3. A safe prime: p = 2q + 1 with q prime as well.
const SIZE: i32 = 256; // bytes in a 2048-bit number

struct Group {
    p: BigNum,
    q: BigNum, // @note The prime order of the group we work in, (p - 1) / 2. Exponents live on a clock with q hours.
    g: BigNum, // @note 2 is a square modulo p, because p is 7 modulo 8, so it generates the group of q elements and not a bigger one.
    ctx: BigNumContext,
}

fn setup() -> Group {
    let p = BigNum::from_hex_str(&P_HEX.concat().replace(' ', "")).unwrap();
    let mut q = BigNum::new().unwrap();
    q.rshift1(&p).unwrap(); // p is odd, so shifting right by one gives (p - 1) / 2
    Group { p, q, g: BigNum::from_u32(2).unwrap(), ctx: BigNumContext::new().unwrap() }
}

fn exp(g: &mut Group, base: &BigNum, e: &BigNum) -> BigNum {
    let mut out = BigNum::new().unwrap();
    out.mod_exp(base, e, &g.p, &mut g.ctx).unwrap();
    out
}
// @end

// @step random
fn random_scalar(g: &Group) -> BigNum {
    let limit = &g.q - &BigNum::from_u32(1).unwrap();
    let mut n = BigNum::new().unwrap();
    limit.rand_range(&mut n).unwrap(); // @note OpenSSL's secure random generator, uniform from 0 to q - 2.
    &n + &BigNum::from_u32(1).unwrap() // @note Shifted to 1 to q - 1, so a zero exponent cannot happen.
}
// @end

// @step challenge
fn challenge(g: &mut Group, y: &BigNum, t: &BigNum, message: &[u8]) -> BigNum {
    let mut buf: Vec<u8> = vec![];
    let items: [Vec<u8>; 4] = [g.g.to_vec_padded(SIZE).unwrap(), t.to_vec_padded(SIZE).unwrap(), y.to_vec_padded(SIZE).unwrap(), message.to_vec()];
    for item in items {
        buf.extend((item.len() as u32).to_be_bytes()); // @note The length goes first, so ab+c and a+bc cannot hash alike.
        buf.extend(item); // @note g, t, y and the message are all inside the hash. Leave out t or y and anyone can forge a proof.
    }
    let digest = hash(MessageDigest::sha256(), &buf).unwrap();
    let mut c = BigNum::new().unwrap();
    c.nnmod(&BigNum::from_slice(&digest).unwrap(), &g.q, &mut g.ctx).unwrap(); // @note 256 bits, far below q, so no reduction happens. A cheater has 1 chance in 2^256.
    c
}
// @end

// @step prove
fn prove(g: &mut Group, x: &BigNum, message: &[u8], r: &BigNum) -> (BigNum, BigNum) {
    let gen = BigNum::from_u32(2).unwrap();
    let y = exp(g, &gen, x);
    let t = exp(g, &gen, r); // @note Message 1, made by the prover alone: t = g^r.
    let c = challenge(g, &y, &t, message); // @note Message 2 is a hash, so no verifier has to be online.
    let (mut cx, mut s) = (BigNum::new().unwrap(), BigNum::new().unwrap());
    cx.mod_mul(&c, x, &g.q, &mut g.ctx).unwrap();
    s.mod_add(r, &cx, &g.q, &mut g.ctx).unwrap(); // @note Message 3: s = r + c*x mod q.
    (t, s)
}
// @end

// @step verify
fn in_group(g: &mut Group, a: &BigNum) -> bool {
    let one = BigNum::from_u32(1).unwrap();
    let q = g.q.to_owned().unwrap();
    *a > one && *a < g.p && exp(g, a, &q) == one // @note Must be a member of the group of q elements, and not 0, 1 or a number outside it.
}

fn verify(g: &mut Group, y: &BigNum, t: &BigNum, s: &BigNum, message: &[u8]) -> bool {
    if !in_group(g, y) || !in_group(g, t) {
        return false;
    }
    if s.is_negative() || *s >= g.q {
        return false; // @note s + q would otherwise give a second proof for the same statement.
    }
    let c = challenge(g, y, t, message);
    let gen = BigNum::from_u32(2).unwrap();
    let left = exp(g, &gen, s);
    let yc = exp(g, y, &c);
    let mut right = BigNum::new().unwrap();
    right.mod_mul(t, &yc, &g.p, &mut g.ctx).unwrap();
    left == right // @note Same check as the toy: g^s = t * y^c.
}
// @end

// @step extract
fn extract(g: &mut Group, c1: &BigNum, s1: &BigNum, c2: &BigNum, s2: &BigNum) -> BigNum {
    let (mut dc, mut ds, mut inv, mut x) = (BigNum::new().unwrap(), BigNum::new().unwrap(), BigNum::new().unwrap(), BigNum::new().unwrap());
    dc.mod_sub(c1, c2, &g.q, &mut g.ctx).unwrap();
    ds.mod_sub(s1, s2, &g.q, &mut g.ctx).unwrap();
    inv.mod_inverse(&dc, &g.q, &mut g.ctx).unwrap();
    x.mod_mul(&ds, &inv, &g.q, &mut g.ctx).unwrap(); // @note One r used twice: s1 - s2 = (c1 - c2)*x, so the secret comes out by one division.
    x
}
// @end

// @step run
fn yes(v: bool) -> &'static str {
    if v { "true" } else { "false" }
}

fn main() {
    let mut g = setup();
    let gen = BigNum::from_u32(2).unwrap();
    let (one, zero) = (BigNum::from_u32(1).unwrap(), BigNum::from_u32(0).unwrap());
    let x = random_scalar(&g);
    let y = exp(&mut g, &gen, &x);
    let r = random_scalar(&g);
    let (t, s) = prove(&mut g, &x, b"log me in", &r);
    println!("group          : RFC 3526 group 14, p has {} bits, q has {} bits", g.p.num_bits(), g.q.num_bits());
    let q = g.q.to_owned().unwrap();
    println!("order of g     : g^q mod p = 1 is {}", yes(exp(&mut g, &gen, &q) == one));
    println!("proof          : t and s are {SIZE} bytes each");
    println!("verify         : accepted={}", yes(verify(&mut g, &y, &t, &s, b"log me in")));
    println!("other message  : accepted={}", yes(verify(&mut g, &y, &t, &s, b"log me out")));
    let other = exp(&mut g, &gen, &(&x + &one));
    println!("other key      : accepted={}", yes(verify(&mut g, &other, &t, &s, b"log me in")));
    println!("tampered s     : accepted={}", yes(verify(&mut g, &y, &t, &(&s + &one), b"log me in")));
    println!("s + q          : accepted={}", yes(verify(&mut g, &y, &t, &(&s + &q), b"log me in")));
    println!("t = 0          : accepted={}", yes(verify(&mut g, &y, &zero, &s, b"log me in")));
    println!("y = 1          : accepted={}", yes(verify(&mut g, &one, &one, &zero, b"log me in")));
    let (t2, s2) = prove(&mut g, &x, b"log me out", &r);
    let c1 = challenge(&mut g, &y, &t, b"log me in");
    let c2 = challenge(&mut g, &y, &t2, b"log me out");
    println!("one r twice    : secret recovered={}", yes(extract(&mut g, &c1, &s, &c2, &s2) == x));
    let r3 = random_scalar(&g);
    let (t3, s3) = prove(&mut g, &x, b"log me out", &r3);
    let c3 = challenge(&mut g, &y, &t3, b"log me out");
    println!("fresh r each   : secret recovered={}", yes(extract(&mut g, &c1, &s, &c3, &s3) == x));
}
// @end
