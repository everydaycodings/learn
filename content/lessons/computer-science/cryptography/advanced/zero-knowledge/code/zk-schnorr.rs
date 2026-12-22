// Schnorr's proof of knowing a secret, in a group of 11 elements, with every round checked by running it. Standard library only.
// The three messages and the check follow RFC 8235 section 2.2 (written there with r = v - a*c; here s = r + c*x). Real sizes come in level 4.
const P: u64 = 23; // p = 23 is prime, q = 11 divides p - 1, and g = 4 has order 11: 4^11 mod 23 = 1
const Q: u64 = 11;
const G: u64 = 4;
const X: u64 = 7; // the secret, which only the prover knows

// @step modpow
fn modpow(mut base: u64, mut exp: u64, m: u64) -> u64 {
    let mut result = 1;
    base %= m;
    while exp > 0 {
        if exp & 1 == 1 {
            result = result * base % m; // @note A 1 bit in the exponent means this power of the base goes into the answer.
        }
        base = base * base % m; // @note Square the base for the next bit: g, g^2, g^4, g^8 ...
        exp >>= 1;
    }
    result
}
// @end

// @step prove
fn commit(r: u64) -> u64 {
    modpow(G, r, P) // @note Message 1: t = g^r. It hides r, because working r out from t is the hard problem.
}

fn respond(r: u64, c: u64, x: u64) -> u64 {
    (r + c * x) % Q // @note Message 3: s = r + c*x on a clock with q hours. r hides x, as a one-time pad hides a message.
}
// @end

// @step verify
fn verify(y: u64, t: u64, c: u64, s: u64) -> bool {
    if c >= Q || s >= Q {
        return false; // @note Without this range check, s + q would pass too: a second proof nobody made.
    }
    if !(t >= 1 && t < P && modpow(t, Q, P) == 1 && y != 1) {
        return false; // @note The numbers must be members of the group of 11. A stray 0 or 5 is turned away before any maths.
    }
    modpow(G, s, P) == t * modpow(y, c, P) % P // @note g^s = g^(r + c*x) = g^r * (g^x)^c = t * y^c. This is the whole check.
}
// @end

// @step simulate
fn simulate(y: u64, c: u64, s: u64) -> u64 {
    modpow(G, s, P) * modpow(y, (Q - c) % Q, P) % P // @note No secret. Pick c and s first, then t = g^s * y^(-c), so that the check holds. y^(-c) is y^(q - c), since y^q = 1.
}
// @end

// @step extract
fn extract(c1: u64, s1: u64, c2: u64, s2: u64) -> u64 {
    (s1 + Q - s2) % Q * modpow((c1 + Q - c2) % Q, Q - 2, Q) % Q // @note Same r, two challenges: s1 - s2 = (c1 - c2)*x. Divide by (c1 - c2), which on a prime clock means multiplying by its power q - 2.
}
// @end

// @step run
fn yes(v: bool) -> &'static str {
    if v { "true" } else { "false" }
}

fn main() {
    let y = modpow(G, X, P);
    println!("group        : p={P} q={Q} g={G}");
    println!("public key   : y = g^x = {y}");
    let (r, c) = (5, 3);
    let t = commit(r);
    let s = respond(r, c, X);
    println!("commit       : r={r} t=g^r={t}");
    println!("challenge    : c={c}");
    println!("response     : s=(r+c*x) mod q={s}");
    println!("check        : g^s={} t*y^c={} accepted={}", modpow(G, s, P), t * modpow(y, c, P) % P, yes(verify(y, t, c, s)));
    let all = (0..Q).all(|a| (0..Q).all(|b| verify(y, commit(a), b, respond(a, b, X))));
    println!("all 121 pairs: {}", yes(all));
    let t0 = simulate(y, 3, 9);
    let alive: Vec<String> = (0..Q).filter(|&b| verify(y, t0, b, 9)).map(|b| b.to_string()).collect();
    println!("cheater      : committed t={t0} and s=9 first, survives {} of {Q} challenges: c={}", alive.len(), alive.join(","));
    let mut honest = std::collections::BTreeSet::new();
    let mut faked = std::collections::BTreeSet::new();
    for a in 0..Q {
        for b in 0..Q {
            honest.insert((commit(a), b, respond(a, b, X)));
            faked.insert((simulate(y, b, a), b, a));
        }
    }
    let accepted = faked.iter().all(|&(t, c, s)| verify(y, t, c, s));
    println!("simulator    : {} transcripts, all accepted={}, same set as honest={}", faked.len(), yes(accepted), yes(faked == honest));
    let s2 = respond(r, 8, X);
    println!("r reused     : c=3 gives s={s}, c=8 gives s={s2}, recovered x={}", extract(3, s, 8, s2));
    println!("s + q        : accepted={}", yes(verify(y, t, c, s + Q)));
}
// @end
