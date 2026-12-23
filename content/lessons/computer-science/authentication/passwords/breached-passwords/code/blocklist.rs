use sha1::{Digest, Sha1};

// The sample replies: made up for this lesson, except the hashes of the passwords. No network is used.
fn replies(prefix: &str) -> Vec<&'static str> {
    match prefix {
        "D8EEF" => vec!["147C2AB7E84CAE79E55F640EBF03967CAEF:267", "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157", "6A1CF7FC98B6A3ACD88752500E445782DEE:101", "DAAFBF599660D547AAF18A1E63878F3F310:153", "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305"],
        "ABF7A" => vec!["197791584EB54F129780E14BF11DC8FA498:190", "217671F6659229FB758736BB5BBD5B1CBB9:353", "AD6438836DBE526AA231ABDE2D0EEF74D42:4200", "BC73F31CD3A6872C4E515E3C89182E17579:219", "F5D2A055E67779D759EB56610B5BE612E69:289"],
        "E7D32" => vec!["062C6801B10BE28214812E8C6711D613C91:331", "206A4F29115ADAB6F9F26A934A9AD67DF85:267", "71C78C6F2795062AF5427EC61B2E0C53C75:310", "B5D5E17AE90FDC2D206259F87278A918251:249", "C262D183CCA230C4D2EA05F34D21923A792:133"],
        _ => vec![],
    }
}
const LOCAL: [&str; 7] = ["password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"];
const MIN_LEN: usize = 15;
const MAX_LEN: usize = 128;

type Fetch = fn(&str) -> Option<String>;

fn service_up(prefix: &str) -> Option<String> {
    Some(replies(prefix).join("\r\n"))
}
fn service_down(_: &str) -> Option<String> {
    None // a timeout, a 503, a dropped connection
}

fn sha1_hex(password: &str) -> String {
    Sha1::digest(password.as_bytes()).iter().map(|b| format!("{:02X}", b)).collect()
}

fn count_in(body: &str, suffix: &str) -> u64 {
    for raw in body.lines() {
        let (s, c) = raw.trim().split_once(':').unwrap_or((raw.trim(), ""));
        if s.to_uppercase() == suffix && !c.is_empty() && c.chars().all(|x| x.is_ascii_digit()) {
            return c.parse().unwrap_or(0);
        }
    }
    0
}

fn usable(body: &Option<String>) -> bool {
    match body {
        Some(b) => b.lines().any(|l| l.split(':').next().unwrap_or("").trim().len() == 35),
        None => false,
    }
}

// @step normalise
fn local_keys(password: &str) -> Vec<String> {
    let low = password.to_lowercase(); // @note Real code normalises to Unicode NFC first. The listing uses ASCII, so only the case is folded.
    let stripped = low.trim_end_matches(|c: char| !c.is_ascii_lowercase()).to_string(); // @note Password123! meets "password": the digits and symbols at the end are dropped for this list only.
    vec![low, stripped]
}
// @end

// @step local
fn local_hit(password: &str, context: &[&str]) -> String {
    for key in local_keys(password) {
        if !key.is_empty() && (LOCAL.contains(&key.as_str()) || context.contains(&key.as_str())) {
            return format!("local list: {}", key);
        }
    }
    String::new()
}
// @end

// @step remote
fn breach_count(password: &str, fetch: Fetch) -> Option<u64> {
    let h = sha1_hex(password);
    let body = fetch(&h[..5]);
    if !usable(&body) {
        return None; // @note A timeout, an error, or a 200 with nothing in it is "unknown", never "not breached".
    }
    Some(count_in(&body.unwrap(), &h[5..]))
}
// @end

// @step decide
fn decide(event: &str, count: Option<u64>, privileged: bool) -> &'static str {
    match count {
        None if event == "login" => "sign in",
        None if privileged => "refuse for now: check unavailable",
        None => "accept, check again later",
        Some(c) if c > 0 && event == "signup" => "refuse: choose another",
        Some(c) if c > 0 => "sign in, then ask for a new password",
        Some(_) if event == "signup" => "accept",
        Some(_) => "sign in",
    }
}

fn screen(password: &str, context: &[&str], fetch: Fetch, privileged: bool) -> (String, String) {
    let n = password.len();
    if n < MIN_LEN {
        return ("refuse".into(), format!("too short: {} of at least {}", n, MIN_LEN));
    }
    if n > MAX_LEN {
        return ("refuse".into(), format!("too long: {} of at most {}", n, MAX_LEN));
    }
    let hit = local_hit(password, context);
    if !hit.is_empty() {
        return ("refuse".into(), hit);
    }
    let count = breach_count(password, fetch);
    let why = match count {
        None => "range check unavailable".to_string(),
        Some(c) if c > 0 => format!("seen {} times in breaches", c),
        Some(_) => "not in the reply".to_string(),
    };
    (decide("signup", count, privileged).to_string(), why)
}
// @end

fn show(label: &str, password: &str, fetch: Fetch, privileged: bool) {
    let (verdict, why) = screen(password, &["alice", "example", "alice@example"], fetch, privileged);
    println!("  {:<30}{} ({})", label, verdict, why);
}

fn main() {
    println!("sign-up, service up");
    show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_up, false);
    show("correct horse battery staple", "correct horse battery staple", service_up, false);
    show("Password1234567", "Password1234567", service_up, false);
    show("Alice20242024202", "Alice20242024202", service_up, false);
    show("short", "short", service_up, false);
    println!("sign-up, service down");
    show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_down, false);
    show("same, admin account", "violet-teapot-marsh-47", service_down, true);
    show("Password1234567", "Password1234567", service_down, false);
    println!("login, password checked again");
    println!("  {:<30}{}", "sunshine1234567, seen", decide("login", breach_count("sunshine1234567", service_up), false));
    println!("  {:<30}{}", "violet-teapot-marsh-47", decide("login", breach_count("violet-teapot-marsh-47", service_up), false));
    println!("  {:<30}{}", "service down", decide("login", None, false));
    let empty = if breach_count("violet-teapot-marsh-47", |_| Some(String::new())).is_none() { "unknown" } else { "clean" };
    println!("empty 200 reply counted as: {}", empty);
    println!("bucket at 800,000,000 passwords: {:.1} hashes share a 5-character prefix", 800000000.0 / 1048576.0);
}
