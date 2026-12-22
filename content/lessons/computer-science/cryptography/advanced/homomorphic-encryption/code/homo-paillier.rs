fn gcd(mut a: u64, mut b: u64) -> u64 {
    while b != 0 { let t = a % b; a = b; b = t; }
    a
}

fn powmod(mut b: u64, mut e: u64, m: u64) -> u64 {
    let mut r = 1;
    b %= m;
    while e > 0 {
        if e & 1 == 1 { r = r * b % m; }
        b = b * b % m;
        e >>= 1;
    }
    r
}

// @step keygen
fn keygen(p: u64, q: u64) -> (u64, u64, u64) {
    let n = p * q;
    let lam = (p - 1) * (q - 1) / gcd(p - 1, q - 1); // @note The least common multiple of p-1 and q-1. This is the secret.
    let mu = (1..n).find(|x| lam * x % n == 1).unwrap(); // @note The inverse of lambda mod n, found by trying every number. Fine for n = 35 only.
    (n, lam, mu)
}
// @end

// @step encrypt
fn encrypt(n: u64, m: u64, r: u64) -> Result<u64, &'static str> {
    if gcd(r, n) != 1 {
        return Err("r shares a factor with n"); // @note A random number with a factor of n would leak that factor.
    }
    let n2 = n * n;
    Ok((1 + m * n) * powmod(r, n, n2) % n2) // @note (1 + m n) hides m in the "n" part; r to the n hides it behind noise that only the key owner can remove.
}
// @end

// @step add
fn add(n: u64, c1: u64, c2: u64) -> u64 {
    c1 * c2 % (n * n) // @note Multiplying two ciphertexts adds the two numbers inside them. The server needs no key for this.
}
// @end

// @step scale
fn scale(n: u64, c: u64, k: u64) -> u64 {
    powmod(c, k, n * n) // @note Adding a number to itself k times is multiplying by k, so a ciphertext to the power k holds k times the number.
}
// @end

// @step decrypt
fn decrypt(n: u64, lam: u64, mu: u64, c: u64) -> u64 {
    let x = powmod(c, lam, n * n); // @note Raising to lambda removes r^n and leaves 1 + (m * lambda) * n.
    (x - 1) / n * mu % n // @note L(x) = (x - 1) / n gives m * lambda. Multiplying by mu gives m.
}
// @end

fn main() {
    let (n, lam, mu) = keygen(5, 7);
    println!("n = {}, n squared = {}, lambda = {}, mu = {}", n, n * n, lam, mu);
    let c1 = encrypt(n, 12, 4).unwrap();
    let c2 = encrypt(n, 9, 3).unwrap();
    println!("Enc(12, r=4) = {}", c1);
    println!("Enc(9, r=3) = {}", c2);
    println!("Enc(12, r=6) = {}", encrypt(n, 12, 6).unwrap());
    let s = add(n, c1, c2);
    println!("sum ciphertext = {}", s);
    println!("decrypted sum = {}", decrypt(n, lam, mu, s));
    let d = scale(n, c1, 2);
    println!("twice Enc(12) = {}, decrypts to {}", d, decrypt(n, lam, mu, d));
    if let Err(e) = encrypt(n, 12, 5) {
        println!("r = 5 refused: {}", e);
    }
}
