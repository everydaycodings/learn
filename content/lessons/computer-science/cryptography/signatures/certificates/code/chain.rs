// Cargo.toml:  sha2 = "=0.10.8"   (the standard library has no SHA-256)
// A certificate chain checked from scratch, with the toy signature of the last lesson. It is a toy: with 19 points anyone can find a private key.
// Run with: cargo run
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
    for bit in format!("{:b}", k).chars() { // @note Double and add, from the top bit of k.
        result = add(result, result);
        if bit == '1' { result = add(result, p); }
    }
    result
}
// @end

// @step certs
// A certificate is its fields plus a signature (R, s) made by its issuer.
#[derive(Clone)]
struct Cert {
    subject: &'static str,
    names: Vec<&'static str>,
    key: (i32, i32),
    issuer: &'static str,
    start: &'static str,
    end: &'static str,
    ca: bool,
    path_len: Option<i32>, // @note None means "no limit".
    r: (i32, i32),
    s: i32,
}

fn cert(subject: &'static str, names: &[&'static str], key: (i32, i32), issuer: &'static str, start: &'static str, end: &'static str, ca: bool, path_len: Option<i32>, r: (i32, i32), s: i32) -> Cert {
    Cert { subject, names: names.to_vec(), key, issuer, start, end, ca, path_len, r, s }
}

fn data() -> [Cert; 5] {
    [
        cert("Example Root CA", &[], (13, 10), "Example Root CA", "2025-01-01", "2045-01-01", true, None, (16, 13), 6),
        cert("Example Issuing CA", &[], (0, 6), "Example Root CA", "2025-06-01", "2035-06-01", true, Some(0), (3, 1), 15),
        cert("bank.example", &["bank.example", "www.bank.example"], (16, 4), "Example Issuing CA", "2026-12-10", "2027-03-10", false, None, (13, 10), 18),
        cert("Mallory Root CA", &[], (3, 1), "Mallory Root CA", "2025-01-01", "2045-01-01", true, None, (9, 16), 18),
        cert("shop.example", &["shop.example"], (3, 1), "bank.example", "2026-12-10", "2027-03-10", false, None, (9, 1), 3),
    ]
}

fn tbs(c: &Cert) -> String { // @note "To be signed": every field as one text, in a fixed order. Whatever is not in this text is not protected.
    let path = c.path_len.map_or("none".to_string(), |n| n.to_string());
    format!("subject={}\nnames={}\nkey={},{}\nissuer={}\nfrom={}\nto={}\nca={}\npathLen={}", c.subject, c.names.join(","), c.key.0, c.key.1, c.issuer, c.start, c.end, c.ca, path)
}
// @end

// @step signature
fn fold(digest: &[u8], m: i32) -> i32 {
    digest.iter().fold(0, |acc, &byte| (acc * 256 + byte as i32) % m) // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m.
}

fn signed_by(c: &Cert, issuer: &Cert) -> bool {
    let q = issuer.key; // @note The check uses the issuer's public key, taken from the issuer's own certificate.
    let mut data = vec![c.r.0 as u8, c.r.1 as u8, q.0 as u8, q.1 as u8];
    data.extend_from_slice(tbs(c).as_bytes());
    let e = fold(&Sha256::digest(&data), N); // @note The same challenge as the last lesson, but the message is the certificate's text.
    (0..N).contains(&c.s) && multiply(c.s, G) == add(Some(c.r), multiply(e, Some(q))) // @note s times G equals R plus e times Q, or the signature is refused.
}
// @end

// @step names
fn host_matches(pattern: &str, host: &str) -> bool {
    let (p, h): (Vec<String>, Vec<String>) = (pattern.to_lowercase().split('.').map(String::from).collect(), host.to_lowercase().split('.').map(String::from).collect());
    if p.len() != h.len() { return false; } // @note A wildcard stands for exactly one label, so the lengths must agree, and no label may be empty.
    p.iter().zip(&h).enumerate().all(|(i, (a, b))| !a.is_empty() && !b.is_empty() && (a == b || (i == 0 && a == "*"))) // @note Only the whole leftmost label can be a star.
}
// @end

// @step chain
// chain[0] is the leaf, then the intermediates the server sent. Returns "ok" or the name of the first check that failed.
fn check(chain: &[Cert], host: &str, today: &str, store: &[Cert]) -> &'static str {
    if !chain[0].names.iter().any(|n| host_matches(n, host)) { return "name"; }
    let anchor = store.iter().find(|r| r.subject == chain[chain.len() - 1].issuer); // @note The root is not sent. Look it up in the store by the name the last certificate gives as its issuer.
    let mut path = chain.to_vec();
    if let Some(r) = anchor { path.push(r.clone()); }
    for (i, c) in path.iter().enumerate() {
        if !(c.start <= today && today <= c.end) { return "dates"; } // @note Dates in YYYY-MM-DD order compare correctly as text. Both ends are inclusive.
        let Some(up) = path.get(i + 1) else { break };
        if c.issuer != up.subject { return "issuer"; }
        if !signed_by(c, up) { return "signature"; }
        if !up.ca { return "ca"; } // @note Without this line, anyone with a certificate could issue certificates.
        if up.path_len.is_some_and(|limit| i as i32 > limit) { return "pathLen"; } // @note i is how many CA certificates sit between the issuer and the leaf.
    }
    if anchor.is_some() { "ok" } else { "trust" }
}
// @end

fn main() {
    let [root, issuing, bank, mallory, forged] = data(); // @note The five certificates of the lesson: the root, the intermediate, bank.example, Mallory's root and shop.example.

    // @step demo
    const TODAY: &str = "2026-12-21";
    let sent = vec![bank.clone(), issuing.clone()];
    let mut edited = bank.clone();
    edited.end = "2040-01-01"; // @note One field changed after signing. The signature covers it, so the check fails.
    let cases: Vec<(&str, Vec<Cert>, &str, &str, Vec<Cert>)> = vec![
        ("bank.example on 2026-12-21", sent.clone(), "bank.example", TODAY, vec![root.clone()]),
        ("wrong name (evil.example)", sent.clone(), "evil.example", TODAY, vec![root.clone()]),
        ("expired (2027-03-11)", sent.clone(), "bank.example", "2027-03-11", vec![root.clone()]),
        ("unknown root (Mallory Root CA)", sent.clone(), "bank.example", TODAY, vec![mallory]),
        ("edited end date", vec![edited, issuing.clone()], "bank.example", TODAY, vec![root.clone()]),
        ("leaf used as CA (shop.example)", vec![forged, bank, issuing], "shop.example", TODAY, vec![root]), // @note shop.example's certificate was signed by the bank's leaf key. The signature is genuine, and the CA flag still stops it.
    ];
    for (label, chain, host, today, store) in cases {
        let verdict = check(&chain, host, today, &store);
        println!("{:<32}: {}", label, if verdict == "ok" { "accepted".to_string() } else { format!("rejected: {}", verdict) });
    }
    // @end
}
