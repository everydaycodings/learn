// A toy license decision service: check a signed entitlement token, look up the rental, count streams, and print the policy
// a license would carry. Wrapping the key for the device is the DRM vendor's job and is not here. A toy of our own.
use openssl::hash::MessageDigest;
use openssl::memcmp;
use openssl::pkey::PKey;
use openssl::sign::Signer;
use std::collections::{HashMap, HashSet};

const SECRET: &str = "lighthouse-demo-secret"; // shared by the service's backend and its license server
const KEY_SD: &str = "7c745cac571cf7d74128e25c83c9a84e"; // Lighthouse, audio and standard definition
const KEY_HD: &str = "5b1d8e47a0c3f6928d4e1b7a6c0f3592"; // Lighthouse, high definition
const KEY_HARBOUR: &str = "c3a1f07e92b64d58a0e7314b9d26c8f5"; // another film
const T0: i64 = 1798000000; // 23 December 2026, 04:26:40 UTC
const START_WINDOW: i64 = 30 * 86400; // 30 days to press play
const PLAY_WINDOW: i64 = 48 * 3600; // 48 hours once started
const LICENSE_TTL: i64 = 6 * 3600; // a streaming license lasts at most 6 hours, then the player renews
const STREAM_LIMIT: usize = 4;
const SESSION_TIMEOUT: i64 = 120; // seconds without a heartbeat before a stream stops counting

fn film(k: &str) -> Option<&'static str> {
    match k {
        KEY_SD | KEY_HD => Some("lighthouse"),
        KEY_HARBOUR => Some("harbour"),
        _ => None,
    }
}
fn track(k: &str) -> &'static str {
    if k == KEY_HD { "hd" } else { "audio+sd" }
}
fn level(device: &str) -> Option<&'static str> { // L1: keys and decoding in hardware. L3: software only.
    match device {
        "alice-phone" | "alice-tv" | "alice-tablet" | "bob-tv" | "dan-tablet" | "carol-phone" | "erin-phone" => Some("L1"),
        "alice-laptop" | "alice-pc" | "mallory-pc" => Some("L3"),
        _ => None,
    }
}

// @step token
fn mac(payload: &str) -> String {
    let key = PKey::hmac(SECRET.as_bytes()).unwrap();
    let mut s = Signer::new(MessageDigest::sha256(), &key).unwrap();
    s.update(payload.as_bytes()).unwrap(); // @note HMAC-SHA-256 over the text of the claims. Only the backend and the license server know the secret.
    s.sign_to_vec().unwrap().iter().map(|b| format!("{:02x}", b)).collect()
}

fn mint(user: &str, kid: &str, device: &str, exp: i64, jti: &str) -> String {
    let p = [user, kid, device, &exp.to_string(), jti].join("|"); // @note The claims: who, which film (by its key ID), which device, when it stops, and a unique token ID.
    format!("{}.{}", p, mac(&p))
}

fn verify(token: &str, now: i64) -> Result<Vec<String>, &'static str> {
    let dot = token.rfind('.').ok_or("bad token")?;
    let f: Vec<String> = token[..dot].split('|').map(String::from).collect();
    if f.len() != 5 || f[3].is_empty() || !f[3].bytes().all(|b| b.is_ascii_digit()) {
        return Err("bad token");
    }
    let (want, got) = (mac(&token[..dot]), &token[dot + 1..]);
    if want.len() != got.len() || !memcmp::eq(want.as_bytes(), got.as_bytes()) { // @note Constant-time comparison (OpenSSL's CRYPTO_memcmp), after a length check because memcmp::eq panics on unequal lengths.
        return Err("bad signature");
    }
    if now >= f[3].parse::<i64>().map_err(|_| "bad token")? { // @note The token is valid for the seconds before exp. At exp it is already over.
        return Err("token expired");
    }
    Ok(f)
}
// @end

struct Server {
    rentals: HashMap<String, (i64, Option<i64>)>, // user|film -> (rented at, first play)
    sessions: HashMap<String, i64>,               // user|device -> last heartbeat
    revoked: HashSet<String>,                     // token IDs of users who logged out
}

// @step rental
fn rental_open(r: &(i64, Option<i64>), now: i64) -> bool {
    match r.1 {
        None => now < r.0 + START_WINDOW, // @note Not started yet: 30 days from renting. At the 30-day second it is over.
        Some(first) => now < first + PLAY_WINDOW, // @note Started: 48 hours from the first play. The clock does not stop when the film is paused.
    }
}
// @end

impl Server {
    // @step streams
    fn streams_in_use(&self, user: &str, device: &str, now: i64) -> usize {
        let me = format!("{}|{}", user, device);
        let prefix = format!("{}|", user);
        self.sessions.iter().filter(|(k, last)| k.starts_with(&prefix) && **k != me && now - **last < SESSION_TIMEOUT).count() // @note Only streams with a recent heartbeat count, and the asking device never counts against itself, so a renewal is not a new stream.
    }
    // @end

    // @step decide
    fn decide(&mut self, token: &str, device: &str, wanted: &[&str], now: i64, offline: bool) -> String {
        let f = match verify(token, now) {
            Ok(f) => f,
            Err(why) => return format!("refused: {}", why),
        };
        let (user, kid, jti) = (&f[0], &f[1], &f[4]);
        if self.revoked.contains(jti) {
            return "refused: token revoked".into(); // @note A blacklist of logged-out token IDs. Short expiry does most of the work; this covers the minutes left.
        }
        if f[2] != device {
            return "refused: token is for another device".into(); // @note The token names a device, so a stolen token does not work on another one.
        }
        let fl = film(kid);
        if fl.is_none() || wanted.is_empty() || wanted.iter().any(|k| film(k) != fl) {
            return "refused: token is for another film".into();
        }
        let fl = fl.unwrap();
        let Some(lv) = level(device) else { return "refused: unknown device".into() };
        let Some(&r) = self.rentals.get(&format!("{}|{}", user, fl)) else { return "refused: not entitled".into() }; // @note Entitlement comes from the service's own records, not from the token alone.
        if !rental_open(&r, now) {
            return "refused: rental window over".into();
        }
        if !offline && self.streams_in_use(user, device, now) >= STREAM_LIMIT {
            return "refused: too many streams".into();
        }
        let names: Vec<&str> = wanted.iter().filter(|&&k| k != KEY_HD || lv == "L1").map(|k| track(k)).collect(); // @note High definition only for hardware-backed devices. A software device still gets the other key.
        // @end
        // @step policy
        let left = r.1.unwrap_or(now) + PLAY_WINDOW - now; // @note Seconds of rental left. If the film has not started, a streaming license starts the 48 hours now.
        let (license, playback) = if offline && r.1.is_none() {
            (r.0 + START_WINDOW - now, PLAY_WINDOW) // @note An offline license that has not started gives the player 48 hours from its first play, counted on the device.
        } else if offline {
            (left, left) // @note A download must outlast the trip, a stream renews every few hours. The last license is cut to the seconds left.
        } else {
            (left.min(LICENSE_TTL), left.min(LICENSE_TTL))
        };
        if !offline {
            self.sessions.insert(format!("{}|{}", user, device), now); // @note Only a successful streaming request records a stream and starts the rental clock.
            self.rentals.get_mut(&format!("{}|{}", user, fl)).unwrap().1.get_or_insert(now);
        }
        format!("ok: license={} playback={} persistent={} keys={}", license, playback, if offline { "yes" } else { "no" }, names.join(","))
    }
    // @end
}

fn show(label: &str, text: &str) {
    println!("{:<36}: {}", label, text);
}

fn ask(s: &mut Server, label: &str, token: &str, device: &str, now: i64, offline: bool) {
    let r = s.decide(token, device, &[KEY_SD, KEY_HD], now, offline);
    show(label, &r);
}

fn mint_for(user: &str, device: &str, now: i64, jti: &str, kid: &str) -> String {
    mint(user, kid, device, now + 300, jti)
}

fn main() {
    let mut s = Server { rentals: HashMap::new(), sessions: HashMap::new(), revoked: HashSet::new() };
    for (k, v) in [
        ("alice|lighthouse", T0 - 2 * 86400),
        ("carol|lighthouse", T0 - START_WINDOW),
        ("erin|lighthouse", T0 - START_WINDOW + 1),
        ("dan|lighthouse", T0 - 10 * 86400),
    ] {
        s.rentals.insert(k.to_string(), (v, None));
    }

    let key = PKey::hmac(b"Jefe").unwrap();
    let mut h = Signer::new(MessageDigest::sha256(), &key).unwrap();
    h.update(b"what do ya want for nothing?").unwrap();
    show("hmac test (RFC 4231 case 2)", &h.sign_to_vec().unwrap().iter().map(|b| format!("{:02x}", b)).collect::<String>());

    ask(&mut s, "alice, phone, first play", &mint_for("alice", "alice-phone", T0, "a1", KEY_SD), "alice-phone", T0, false);
    ask(&mut s, "alice, laptop (software only)", &mint_for("alice", "alice-laptop", T0 + 10, "a2", KEY_SD), "alice-laptop", T0 + 10, false);
    ask(&mut s, "alice, tv", &mint_for("alice", "alice-tv", T0 + 20, "a3", KEY_SD), "alice-tv", T0 + 20, false);
    ask(&mut s, "alice, tablet", &mint_for("alice", "alice-tablet", T0 + 30, "a4", KEY_SD), "alice-tablet", T0 + 30, false);
    ask(&mut s, "alice, pc: the fifth stream", &mint_for("alice", "alice-pc", T0 + 40, "a5", KEY_SD), "alice-pc", T0 + 40, false);
    ask(&mut s, "fifth stream, phone 119 s old", &mint_for("alice", "alice-pc", T0 + 119, "a6", KEY_SD), "alice-pc", T0 + 119, false);
    ask(&mut s, "fifth stream, phone 120 s old", &mint_for("alice", "alice-pc", T0 + 120, "a7", KEY_SD), "alice-pc", T0 + 120, false);
    ask(&mut s, "alice, laptop renews", &mint_for("alice", "alice-laptop", T0 + 125, "a8", KEY_SD), "alice-laptop", T0 + 125, false);
    ask(&mut s, "alice, tv, offline copy", &mint_for("alice", "alice-tv", T0 + 130, "a9", KEY_SD), "alice-tv", T0 + 130, true);
    ask(&mut s, "dan, tablet, offline, not started", &mint_for("dan", "dan-tablet", T0, "d1", KEY_SD), "dan-tablet", T0, true);
    ask(&mut s, "carol, rented exactly 30 days ago", &mint_for("carol", "carol-phone", T0, "c1", KEY_SD), "carol-phone", T0, false);
    ask(&mut s, "erin, rented 30 days less 1 s", &mint_for("erin", "erin-phone", T0, "e1", KEY_SD), "erin-phone", T0, false);
    ask(&mut s, "tablet, token ends next second", &mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a10"), "alice-tablet", T0 + 399, false);
    ask(&mut s, "tablet, token ends this second", &mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a11"), "alice-tablet", T0 + 400, false);
    ask(&mut s, "token for Harbour, Lighthouse keys", &mint_for("alice", "alice-phone", T0 + 410, "a12", KEY_HARBOUR), "alice-phone", T0 + 410, false);
    let good = mint_for("alice", "alice-phone", T0 + 420, "a13", KEY_SD);
    ask(&mut s, "token edited to say mallory", &good.replacen("alice|", "mallory|", 1), "alice-phone", T0 + 420, false);
    ask(&mut s, "alice's phone token on her pc", &good, "alice-pc", T0 + 420, false);
    let out1 = mint_for("alice", "alice-phone", T0 + 430, "x9", KEY_SD);
    ask(&mut s, "phone, before logging out", &out1, "alice-phone", T0 + 430, false);
    s.revoked.insert("x9".to_string()); // alice logs out
    ask(&mut s, "same token, after logging out", &out1, "alice-phone", T0 + 431, false);
    ask(&mut s, "signed token, user has no rental", &mint_for("mallory", "mallory-pc", T0 + 440, "m1", KEY_SD), "mallory-pc", T0 + 440, false);
    ask(&mut s, "signed token, unknown device", &mint_for("alice", "alice-fridge", T0 + 450, "a14", KEY_SD), "alice-fridge", T0 + 450, false);
    ask(&mut s, "phone, 1 s before the 48 h mark", &mint_for("alice", "alice-phone", T0 + PLAY_WINDOW - 1, "a15", KEY_SD), "alice-phone", T0 + PLAY_WINDOW - 1, false);
    ask(&mut s, "phone, at the 48 h mark", &mint_for("alice", "alice-phone", T0 + PLAY_WINDOW, "a16", KEY_SD), "alice-phone", T0 + PLAY_WINDOW, false);
}
