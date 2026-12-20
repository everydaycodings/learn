// Textbook RSA with tiny primes. For learning only: never use it to protect anything.

// @step gcd
fn gcd(mut a: i64, mut b: i64) -> i64 {
    while b != 0 {
        (a, b) = (b, a % b); // @note Euclid's idea: gcd(a, b) is the same as gcd(b, a mod b), until nothing is left over.
    }
    a // @note The last non-zero number is the greatest common divisor.
}
// @end

// @step inverse
fn mod_inverse(a: i64, m: i64) -> Option<i64> {
    let (mut old_r, mut r) = (a, m); // @note Remainders of Euclid's algorithm, starting from a and m.
    let (mut old_x, mut x) = (1, 0); // @note Tracks how many a's each remainder is made of, so we end with a·x ≡ 1 (mod m).
    while r != 0 {
        let q = old_r / r; // @note How many times r fits into old_r.
        (old_r, r) = (r, old_r - q * r);
        (old_x, x) = (x, old_x - q * x);
    }
    if old_r == 1 { Some(old_x.rem_euclid(m)) } else { None } // @note Only when gcd(a, m) is 1 does an inverse exist. rem_euclid keeps a negative result between 0 and m - 1.
}
// @end

// @step power
fn mod_pow(mut base: i64, mut exp: i64, n: i64) -> i64 {
    let mut result = 1;
    base %= n; // @note Work with the remainder from the start so numbers stay small.
    while exp > 0 {
        if exp & 1 == 1 {
            result = result * base % n; // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
        }
        base = base * base % n; // @note Square the base: base, base², base⁴, base⁸ and so on, each time mod n.
        exp >>= 1; // @note Move to the next binary digit of the exponent.
    }
    result
}
// @end

fn main() {
    // @step keys
    let (p, q) = (5, 11); // @note Two secret primes. Real ones have over 300 digits each.
    let n = p * q; // @note The modulus, 55. It is public.
    let phi = (p - 1) * (q - 1); // @note 40. How many numbers below n share no factor with n. Only someone who knows p and q can work this out.
    let mut e = 3; // @note The public exponent: the smallest odd number that shares no factor with phi.
    while gcd(e, phi) != 1 {
        e += 2;
    }
    let d = mod_inverse(e, phi).unwrap(); // @note The private exponent: e·d leaves remainder 1 when divided by phi.
    println!("n={n} phi={phi} e={e} d={d}");
    // @end

    // @step encrypt
    let word = "HELLO";
    let cipher: Vec<i64> = word.bytes().map(|c| mod_pow(c as i64 - 64, e, n)).collect(); // @note A=1 up to Z=26, then the whole lock: raise to e, mod n. Only the public key is used.
    let shown: Vec<String> = cipher.iter().map(|c| c.to_string()).collect();
    println!("cipher: {}", shown.join(" "));
    // @end

    // @step decrypt
    let plain: String = cipher.iter().map(|&c| (mod_pow(c, d, n) + 64) as u8 as char).collect(); // @note The same move with d. Only the owner of d can do it.
    println!("plain: {plain}");
    // @end
}
