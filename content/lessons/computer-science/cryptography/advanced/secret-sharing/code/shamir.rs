// Shamir's secret sharing over a prime field: secret 1234, any 3 of 5, prime 2087. The getrandom crate asks the operating system.
// The lesson's fixed polynomial is labelled below. Real splits take their numbers from getrandom.
use std::fmt::Display;

const P: u64 = 2087;
type Share = (u64, u64);

// @step field
fn inverse(a: u64, p: u64) -> Result<u64, &'static str> {
    if a % p == 0 {
        return Err("zero has no inverse");
    }
    let (mut r, mut b, mut e) = (1, a % p, p - 2);
    while e > 0 {
        // @note Square and multiply: a to the power p - 2 is the number that multiplies with a to give 1.
        if e % 2 == 1 {
            r = r * b % p;
        }
        b = b * b % p;
        e /= 2;
    }
    Ok(r)
}

fn evaluate(coefs: &[u64], x: u64, p: u64) -> u64 {
    // @note Horner's rule: start from the highest power and fold one coefficient in at a time.
    coefs.iter().rev().fold(0, |y, c| (y * x + c) % p)
}
// @end

// @step split
fn random_coefs(k: usize, p: u64) -> Vec<u64> {
    let limit = 65536 / p * p; // @note Throw away draws above this line, so no value is likelier than another.
    let mut out = vec![];
    while out.len() < k - 1 {
        let mut b = [0u8; 2];
        getrandom::getrandom(&mut b).unwrap(); // @note Operating system randomness. Never a clock-seeded generator.
        let v = u16::from_be_bytes(b) as u64;
        if v < limit {
            out.push(v % p);
        }
    }
    out
}

fn split(secret: u64, k: usize, n: usize, p: u64, coefs: &[u64]) -> Result<Vec<Share>, &'static str> {
    if secret >= p {
        return Err("secret out of range");
    }
    if k < 2 {
        return Err("threshold below 2");
    }
    if k > n {
        return Err("threshold above shares");
    }
    if n as u64 >= p || coefs.len() != k - 1 || coefs.iter().any(|&c| c >= p) {
        return Err("bad numbers");
    }
    let poly: Vec<u64> = std::iter::once(secret).chain(coefs.iter().copied()).collect(); // @note The secret is the constant term, so it is the height at x = 0.
    Ok((1..=n as u64).map(|x| (x, evaluate(&poly, x, p))).collect()) // @note Shares start at x = 1. Never hand out x = 0: that is the secret itself.
}
// @end

// @step combine
fn combine(shares: &[Share], k: usize, p: u64) -> Result<u64, &'static str> {
    if shares.is_empty() {
        return Err("no shares");
    }
    if shares.len() < k {
        return Err("too few shares");
    }
    if shares.iter().any(|s| s.0 == 0) {
        return Err("x is zero");
    }
    for (i, a) in shares.iter().enumerate() {
        if shares[..i].iter().any(|b| b.0 == a.0) {
            return Err("duplicate x");
        }
    }
    if shares.iter().any(|s| s.0 >= p || s.1 >= p) {
        return Err("number out of range");
    }
    let mut total = 0;
    for (i, &(xi, yi)) in shares.iter().enumerate() {
        let (mut num, mut den) = (1, 1);
        for (j, &(xj, _)) in shares.iter().enumerate() {
            if i != j {
                num = num * xj % p; // @note The top of the weight: every other x, multiplied together.
                den = den * ((xj + p - xi) % p) % p; // @note The bottom: how far each other x is from this one.
            }
        }
        total = (total + yi * num % p * inverse(den, p)?) % p; // @note Weight times height, summed. This is the value of the curve at x = 0.
    }
    Ok(total)
}
// @end

fn attempt<T: Display>(r: Result<T, &'static str>) -> String {
    match r {
        Ok(v) => v.to_string(),
        Err(e) => format!("refused ({e})"),
    }
}

fn groups_of(items: &[Share], k: usize) -> Vec<Vec<Share>> {
    if k == 0 {
        return vec![vec![]];
    }
    let mut out = vec![];
    for i in 0..items.len() {
        for mut rest in groups_of(&items[i + 1..], k - 1) {
            rest.insert(0, items[i]);
            out.push(rest);
        }
    }
    out
}

// @step demo
// the one curve s + a1 x + a2 x^2 through the shares at x = 1 and x = 2
fn fit(held: &[Share], s: u64, p: u64) -> [u64; 3] {
    let (y1, y2) = (held[0].1, held[1].1);
    let a2 = (y2 + 2 * p - 2 * y1 % p + s) % p * inverse(2, p).unwrap() % p;
    [s, (y1 + 2 * p - s - a2) % p, a2]
}

fn main() {
    let lesson = [1234u64, 90, 55]; // the lesson's fixed polynomial: 1234 + 90x + 55x^2. Labelled test numbers, not random.
    let shares = split(1234, 3, 5, P, &lesson[1..]).unwrap();
    let parts: Vec<String> = shares.iter().map(|(x, y)| format!("({x},{y})")).collect();
    println!("prime 2087, secret 1234, any 3 of 5");
    println!("polynomial       : 1234 + 90x + 55x^2");
    println!("shares           : {}", parts.join(" "));
    println!("shares 1 2 3     : {}", combine(&shares[0..3], 3, P).unwrap());
    println!("shares 2 4 5     : {}", combine(&[shares[1], shares[3], shares[4]], 3, P).unwrap());
    let groups = groups_of(&shares, 3);
    let good = groups.iter().filter(|g| combine(g, 3, P) == Ok(1234)).count();
    println!("all {} groups    : {} of {} give 1234", groups.len(), good, groups.len());
    println!("two shares       : {}", attempt(combine(&shares[..2], 3, P)));
    println!("two, pretend k=2 : {} (not 1234)", combine(&shares[..2], 2, P).unwrap());
    let held = &shares[..2];
    let fits = (0..P).filter(|&s| held.iter().all(|&(x, y)| evaluate(&fit(held, s, P), x, P) == y)).count();
    println!("secrets that fit shares 1 and 2 : {fits} of {P}");
    println!("curve for secret 1234 : {}", if fit(held, 1234, P) == lesson { "yes" } else { "no" });
    let c = fit(held, 500, P);
    println!("curve for secret 500  : [{}, {}, {}]", c[0], c[1], c[2]);
    let mut bad = shares.clone();
    bad[2] = (3, bad[2].1 + 1);
    println!("share 3 changed  : {} (wrong, and nothing says so)", combine(&bad[0..3], 3, P).unwrap());
    println!("empty list       : {}", attempt(combine(&[], 3, P)));
    println!("threshold 6 of 5 : {}", attempt(split(1234, 6, 5, P, &[1, 1, 1, 1, 1]).map(|_| 0)));
    println!("threshold 1      : {}", attempt(split(1234, 1, 5, P, &[]).map(|_| 0)));
    println!("secret 2087      : {}", attempt(split(2087, 3, 5, P, &[1, 2]).map(|_| 0)));
    println!("secret 0         : {}", combine(&split(0, 3, 5, P, &[7, 9]).unwrap()[..3], 3, P).unwrap());
    println!("duplicate x      : {}", attempt(combine(&[shares[0], shares[1], shares[1]], 3, P)));
    println!("x = 0            : {}", attempt(combine(&[(0, 1234), shares[0], shares[1]], 3, P)));
    let fresh = split(1234, 3, 5, P, &random_coefs(3, P)).unwrap();
    println!("random split     : rebuilt {} | same shares as above: {}", combine(&fresh[1..4], 3, P).unwrap(), if fresh == shares { "yes" } else { "no" });
}
// @end
