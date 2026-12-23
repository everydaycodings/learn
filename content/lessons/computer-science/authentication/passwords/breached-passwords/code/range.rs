use sha1::{Digest, Sha1};

// The sample replies: made up for this lesson, except that the hash of "password" is real. No network is used.
fn replies(prefix: &str) -> Vec<&'static str> {
    match prefix {
        "5BAA6" => vec![
        "075B2ADBE5876BD30689A245D5279EF4200:269",
        "1296C967D993C36654644B3C11D89D855A3:346",
        "1E4C9B93F3F0682250B6CF8331B7EE68FD8:9800000",
        "302F4D97B83682169D02C574D212D0D0AB3:170",
        "37D0DF52384A679C93E3D01E8A83A202D76:236",
        "5C2B0D3F1A9E47B8826D0F13A5E7C940B21:0",
        "A8C7011220CC902D9FFC5B6FDD8904088B0:51",
        "E8F5CB3F02BDF672D1686C692F47C1D4F48:163",
        "F61166034634547BAD770328C44B56D4F16:373",
        "FA09C3D8E1B5724F60A8D93E27C1B05E4D6:0",
        ],
        "D8EEF" => vec![
        "147C2AB7E84CAE79E55F640EBF03967CAEF:267",
        "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157",
        "6A1CF7FC98B6A3ACD88752500E445782DEE:101",
        "6A3AA2D3DEFFE57EC8D31FAF7EB4146A840:327",
        "DAAFBF599660D547AAF18A1E63878F3F310:153",
        "EC768E494BB6658507312503C8D21E46914:80",
        "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305",
        ],
        _ => vec![],
    }
}

fn fetch_range(prefix: &str) -> String {
    replies(prefix).join("\r\n")
}

// @step hash
fn sha1_hex(password: &str) -> String {
    let digest = Sha1::digest(password.as_bytes());
    digest.iter().map(|b| format!("{:02X}", b)).collect() // @note SHA-1 of the UTF-8 bytes, in upper-case hex: 40 characters. The service uses this form.
}
// @end

// @step split
fn split_hash(h: &str) -> (&str, &str) {
    h.split_at(5) // @note The prefix goes to the service. The 35-character suffix never leaves this machine.
}
// @end

// @step parse
fn parse_range(body: &str) -> Vec<(String, u64)> {
    let mut rows: Vec<(String, u64)> = Vec::new();
    for raw in body.lines() {
        let (suffix, count) = raw.trim().split_once(':').unwrap_or((raw.trim(), ""));
        if suffix.len() != 35 || !suffix.chars().all(|c| c.is_ascii_hexdigit()) {
            continue; // @note Blank lines and junk are skipped, not trusted.
        }
        if count.is_empty() || count.len() > 15 || !count.chars().all(|c| c.is_ascii_digit()) {
            continue;
        }
        let suffix = suffix.to_uppercase();
        if !rows.iter().any(|(s, _)| *s == suffix) {
            rows.push((suffix, count.parse().unwrap()));
        }
    }
    rows
}
// @end

// @step find
fn count_in(rows: &[(String, u64)], suffix: &str) -> u64 {
    for (s, count) in rows {
        if *s == suffix.to_uppercase() {
            return *count; // @note A padding row has count 0, so it can never look like a match.
        }
    }
    0
}
// @end

// @step check
fn check(password: &str) -> (String, String, Vec<(String, u64)>, u64) {
    let h = sha1_hex(password);
    let (prefix, suffix) = split_hash(&h);
    let rows = parse_range(&fetch_range(prefix));
    let n = count_in(&rows, suffix);
    (prefix.to_string(), suffix.to_string(), rows, n)
}
// @end

fn main() {
    for pw in ["password", "violet-teapot-marsh-47"] {
        let (prefix, suffix, rows, n) = check(pw);
        let pad = rows.iter().filter(|(_, c)| *c == 0).count();
        println!("{}", pw);
        println!("  sha-1   {}", sha1_hex(pw));
        println!("  prefix  {} (sent)", prefix);
        println!("  suffix  {} (kept)", suffix);
        println!("  reply   {} lines, {} padding", rows.len(), pad);
        println!("  found   {} times: {}", n, if n > 0 { "breached" } else { "not breached" });
    }
    println!("edge cases");
    let d = replies("D8EEF");
    println!("  empty reply            : {}", count_in(&parse_range(""), "1E4C9B93F3F0682250B6CF8331B7EE68FD8"));
    println!("  lower-case suffix      : {}", count_in(&parse_range(&fetch_range("5BAA6")), "1e4c9b93f3f0682250b6cf8331b7ee68fd8"));
    println!("  junk and blank lines   : {} usable row", parse_range(&format!("\noops\nAB:3\n{}:x\n{}", d[0], d[1])).len());
    println!("  padding row asked for  : {}", count_in(&parse_range(&fetch_range("5BAA6")), "5C2B0D3F1A9E47B8826D0F13A5E7C940B21"));
    println!("  repeated suffix        : {}", count_in(&parse_range(&format!("{}\n{}:999", d[0], &d[0][..35])), "147C2AB7E84CAE79E55F640EBF03967CAEF"));
    println!("  empty password         : {}", &sha1_hex("")[..5]);
}
