// The account side of passkeys: the options we send at registration, the checks on the response, what we store, and what keeps Alice from locking herself out.
// The sha2, base64 and serde_json crates (the standard library has none of them). The registration response below is built the way a browser builds it
// (attestation "none"); a real server gets it from navigator.credentials.create().
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashSet;

const RP_ID: &str = "example.com";
const RP_NAME: &str = "Example";
const ORIGINS: [&str; 1] = ["https://login.example.com"];
const LIFE: i64 = 120;
const ISSUED_AT: i64 = 1000;
// 64 random bytes in real code (the rand or getrandom crate); no name, no email
const HANDLE: &str = "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650";
const CHAL1: &str = "RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo";
// issued for the registration page, with the session each belongs to
const CHALLENGES: [(&str, &str); 2] = [(CHAL1, "r1"), ("DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI", "r2")];
const CLIENT: &str = r#"{"type":"webauthn.create","challenge":"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo","origin":"https://login.example.com","crossOrigin":false}"#;
const CLIENT_2: &str = r#"{"type":"webauthn.create","challenge":"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI","origin":"https://login.example.com","crossOrigin":false}"#;
// rpIdHash (32) | flags 45 (UP, UV, AT) | counter (4) | AAGUID (16) | id length (2) | id (16) | public key in COSE form (77)
const AUTH: &str = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce1947450000000000000000000000000000000000000000001098ae178307cf96da4d8b9b83d8a0d77ba501020326200121582060fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb62258207903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299";
const RECOVERY_HASHES: [&str; 2] = ["2a0f1f4a5cb998c54c4d890b4a7bd22697b48d9cf31c9272c43cd66fd93cc33f", "ce0f2615fa62d1d23a736e72ff7fabfffd2380ab10655d2c82927fed903ed291"];

#[derive(Default)]
struct Server { known_ids: HashSet<String>, used: HashSet<String> }
type Line = (&'static str, bool, String);

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}
fn tohex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn sha256(b: &[u8]) -> Vec<u8> {
    Sha256::digest(b).to_vec()
}

// @step options
fn options(existing_ids: &[String]) -> Value {
    json!({
        "challenge": CHAL1, // @note 32 random bytes from the operating system, remembered with the session that asked. Here a fixed one, so the output repeats.
        "rp": { "id": RP_ID, "name": RP_NAME },
        "user": { "id": URL_SAFE_NO_PAD.encode(unhex(HANDLE)), "name": "alice@example.com", "displayName": "Alice" }, // @note The id is the user handle: random, at most 64 bytes, never an email or a name. The name is only shown on screen.
        "pubKeyCredParams": [{ "type": "public-key", "alg": -7 }, { "type": "public-key", "alg": -257 }], // @note Algorithms we can verify, best first: -7 is ES256 (ECDSA on P-256), -257 is RS256.
        "excludeCredentials": existing_ids.iter().map(|id| json!({ "type": "public-key", "id": id })).collect::<Vec<_>>(), // @note Passkeys Alice already has here. The browser will not make a second one on the same device.
        "authenticatorSelection": { "residentKey": "required", "userVerification": "required" }, // @note A discoverable credential, so sign-in can start with no username, and a fingerprint, face or PIN every time.
        "attestation": "none", // @note We do not ask which device model made the key.
    })
}
// @end

// @step cose
fn parse_cose(b: &[u8]) -> Option<(i32, Vec<u8>)> {
    // a5 = map of five; 1:2 = key type EC2; 3:alg; -1:1 = curve P-256; -2 = x (32 bytes); -3 = y (32 bytes)
    let fixed = [(0, 0xa5), (1, 1), (2, 2), (3, 3), (5, 0x20), (6, 1), (7, 0x21), (8, 0x58), (9, 0x20), (42, 0x22), (43, 0x58), (44, 0x20)];
    if b.len() != 77 || fixed.iter().any(|&(i, v)| b[i] != v) || !(0x20..=0x37).contains(&b[4]) { // @note This reads exactly one layout and refuses everything else. A real server uses a CBOR library.
        return None;
    }
    Some((-1 - (b[4] as i32 - 0x20), [&[4u8][..], &b[10..42], &b[45..77]].concat()))
}
// @end

fn verify_registration(srv: &mut Server, session: &str, now: i64, client: &str, auth: &[u8], transports: &[&str]) -> (Vec<Line>, Option<Vec<(&'static str, String)>>) {
    let mut lines: Vec<Line> = vec![];

    // @step response
    let c: Value = serde_json::from_str(client).unwrap_or(Value::Null);
    let n = if auth.len() >= 55 { u16::from_be_bytes([auth[53], auth[54]]) as usize } else { 0 };
    if !c.is_object() || auth.len() < 55 + n + 77 || auth[32] & 0x40 == 0 { // @note Attested credential data is only there when the AT flag (bit 6) is set. Check every length before slicing.
        lines.push(("format", false, "client data is not JSON or no attested credential data".into()));
        return (lines, None);
    }
    let (flags, cred_id, cose) = (auth[32], &auth[55..55 + n], &auth[55 + n..]);
    lines.push(("format", true, format!("{} bytes of authenticator data", auth.len())));
    let kind = c["type"].as_str().unwrap_or("null");
    lines.push(("type", kind == "webauthn.create", format!("\"{}\"", kind))); // @note A registration response must say webauthn.create. A sign-in answer (webauthn.get) must not register a key.
    if kind != "webauthn.create" {
        return (lines, None);
    }
    let chal = c["challenge"].as_str().unwrap_or("");
    let issued_to = CHALLENGES.iter().find(|(v, _)| *v == chal).map(|(_, s)| *s);
    let used = srv.used.contains(chal);
    if issued_to == Some(session) {
        srv.used.insert(chal.to_string());
    }
    let (ok, detail) = match issued_to {
        None => (false, "not one we issued"),
        Some(s) if s != session => (false, "issued to another session"),
        _ if used => (false, "already used"),
        _ if now - ISSUED_AT >= LIFE => (false, "expired"),
        _ => (true, "issued by us, first use"),
    };
    lines.push(("challenge", ok, detail.into()));
    if !ok {
        return (lines, None);
    }
    let origin = c["origin"].as_str().unwrap_or("null");
    let allowed = ORIGINS.contains(&origin);
    lines.push(("origin", allowed, if allowed { origin.to_string() } else { format!("{} is not on our list", origin) }));
    if !allowed {
        return (lines, None);
    }
    let right = auth[..32] == sha256(RP_ID.as_bytes())[..];
    lines.push(("rpIdHash", right, if right { format!("SHA-256 of {}", RP_ID) } else { "hash of another site".into() }));
    if !right {
        return (lines, None);
    }
    // @end

    // @step store
    let upuv = flags & 1 == 1 && flags & 4 == 4;
    let why = if flags & 1 == 0 { "user not present (UP=0)" } else if flags & 4 == 0 { "user not verified (UV=0)" } else { "UP=1 UV=1" };
    lines.push(("user", upuv, why.into())); // @note We asked for user verification, so UV must be set. UP must always be set.
    if !upuv {
        return (lines, None);
    }
    let (be, bs) = ((flags >> 3) & 1, (flags >> 4) & 1);
    let impossible = bs == 1 && be == 0;
    lines.push(("backup", !impossible, if impossible { "BS=1 but BE=0: impossible".into() } else { format!("BE={} BS={}", be, bs) })); // @note BE (can be backed up) is fixed for the life of the passkey. BS (is backed up now) can change. BS without BE cannot be true.
    if impossible {
        return (lines, None);
    }
    let key = parse_cose(cose);
    let good_key = matches!(key, Some((-7, _)));
    let why = match &key {
        None => "not an ES256 key layout".to_string(),
        Some((-7, _)) => "ES256, P-256 point of 65 bytes".to_string(),
        Some((alg, _)) => format!("alg {} is not one we asked for", alg),
    };
    lines.push(("key", good_key, why)); // @note The key must use an algorithm from the list we sent in the options.
    if !good_key {
        return (lines, None);
    }
    let id = tohex(cred_id);
    let fresh = !srv.known_ids.contains(&id) && cred_id.len() <= 1023;
    let why = if fresh { format!("{} bytes, new", cred_id.len()) } else if cred_id.len() <= 1023 { "already registered".into() } else { "longer than 1023 bytes".to_string() };
    lines.push(("credential id", fresh, why)); // @note Two accounts must never share a credential id. Refusing a duplicate stops someone from registering a copy of a victim's passkey as their own.
    if !fresh {
        return (lines, None);
    }
    srv.known_ids.insert(id.clone());
    let backup = if be == 1 { if bs == 1 { "synced" } else { "can sync, not yet" } } else { "device-bound" };
    let record = vec![ // @note The credential record: everything sign-in will need later. The counter starts at what the passkey reported, and the backup flags are stored for later comparison.
        ("id", id), ("public key", tohex(&key.unwrap().1)), ("sign count", u32::from_be_bytes([auth[33], auth[34], auth[35], auth[36]]).to_string()),
        ("backup", backup.to_string()), ("user verified", if flags & 4 != 0 { "yes" } else { "no" }.to_string()), ("transports", transports.join(",")),
    ];
    (lines, Some(record))
    // @end
}

// @step recovery
fn remove_check(passkeys: u32, has_recovery: bool) -> &'static str {
    if passkeys - 1 >= 1 { "ok" } else if has_recovery { "ok, but only a recovery code is left" } else { "refused: add another passkey first" } // @note Never let the last way in disappear. If one passkey is all there is, ask for a second one first.
}

fn redeem_recovery(hashes: &mut Vec<String>, code: &str) -> &'static str {
    let h = tohex(&sha256(code.trim().to_lowercase().as_bytes())); // @note Codes are 80 random bits, so a fast hash is enough: there is nothing to guess. Normalise what the user typed before hashing.
    match hashes.iter().position(|x| *x == h) {
        None => "refused",
        Some(i) => {
            hashes.remove(i); // @note Each code works once.
            "accepted, code used up"
        }
    }
}
// @end

fn main() {
    // @step demo
    let mut srv = Server::default();
    let o = options(&[]);
    println!("== registration options");
    println!("challenge              : {} ({} characters)", o["challenge"].as_str().unwrap(), o["challenge"].as_str().unwrap().len());
    println!("rp                     : {} ({})", o["rp"]["id"].as_str().unwrap(), o["rp"]["name"].as_str().unwrap());
    println!("user.id                : {} characters, from {} random bytes", o["user"]["id"].as_str().unwrap().len(), unhex(HANDLE).len());
    println!("user.name              : {}", o["user"]["name"].as_str().unwrap());
    let algs: Vec<String> = o["pubKeyCredParams"].as_array().unwrap().iter().map(|p| p["alg"].to_string()).collect();
    println!("pubKeyCredParams       : {}", algs.join(", "));
    println!("excludeCredentials     : {} passkeys already registered", o["excludeCredentials"].as_array().unwrap().len());
    println!("authenticatorSelection : residentKey={} userVerification={}", o["authenticatorSelection"]["residentKey"].as_str().unwrap(), o["authenticatorSelection"]["userVerification"].as_str().unwrap());
    println!("attestation            : {}", o["attestation"].as_str().unwrap());
    println!("== genuine registration");
    let auth = unhex(AUTH);
    let (lines, record) = verify_registration(&mut srv, "r1", 1012, CLIENT, &auth, &["internal"]);
    for (name, ok, detail) in &lines {
        println!("  {:<13} {} {}", name, if *ok { "ok  " } else { "FAIL" }, detail);
    }
    println!("== stored record");
    for (k, v) in record.unwrap() {
        println!("  {:<13}: {}", k, v);
    }
    let edit = |i: usize, v: u8| { let mut b = auth.clone(); b[i] = v; b };
    let lookalike = CLIENT.replacen(".com", ".com.evil.test", 1);
    let sign_in = CLIENT.replacen("webauthn.create", "webauthn.get", 1);
    // each case: name, server (None means the one used above), session, client data, authenticator data
    let cases: Vec<(&str, Option<Server>, &str, &str, Vec<u8>)> = vec![
        ("same answer again", None, "r1", CLIENT, auth.clone()),
        ("same passkey, new challenge", None, "r2", CLIENT_2, auth.clone()),
        ("sign-in answer, not a registration", Some(Server::default()), "r1", &sign_in, auth.clone()),
        ("lookalike origin", Some(Server::default()), "r1", &lookalike, auth.clone()),
        ("other site's hash", Some(Server::default()), "r1", CLIENT, edit(0, auth[0] ^ 1)),
        ("user not verified", Some(Server::default()), "r1", CLIENT, edit(32, 0x41)),
        ("backed up but not eligible", Some(Server::default()), "r1", CLIENT, edit(32, 0x55)),
        ("key for another algorithm", Some(Server::default()), "r1", CLIENT, edit(75, 0x27)),
        ("no credential data (AT=0)", Some(Server::default()), "r1", CLIENT, edit(32, 0x05)),
        ("cut short", Some(Server::default()), "r1", CLIENT, auth[..100].to_vec()),
        ("empty client data", Some(Server::default()), "r1", "", auth.clone()),
    ];
    for (name, own, session, client, a) in cases {
        let (ls, rec) = match own {
            Some(mut fresh) => verify_registration(&mut fresh, session, 1012, client, &a, &["internal"]),
            None => verify_registration(&mut srv, session, 1012, client, &a, &["internal"]),
        };
        println!("{:<35}: {}", name, if rec.is_some() { "stored".to_string() } else { format!("rejected: {}", ls.last().unwrap().2) });
    }
    println!("== removing passkeys");
    println!("{:<35}: {}", "only passkey, no recovery codes", remove_check(1, false));
    println!("{:<35}: {}", "one of two passkeys", remove_check(2, false));
    println!("{:<35}: {}", "only passkey, recovery codes left", remove_check(1, true));
    println!("== recovery codes");
    let mut hashes: Vec<String> = RECOVERY_HASHES.iter().map(|s| s.to_string()).collect();
    println!("{:<35}: {}", "right code", redeem_recovery(&mut hashes, "4fa9-27cc-b8e1-0d35-96ab"));
    println!("{:<35}: {}", "same code again", redeem_recovery(&mut hashes, "4fa9-27cc-b8e1-0d35-96ab"));
    println!("{:<35}: {}", "capitals and spaces", redeem_recovery(&mut hashes, " E03D-5B71-AA42-C8F6-1790 "));
    println!("{:<35}: {}", "wrong code", redeem_recovery(&mut hashes, "0000-0000-0000-0000-0000"));
    println!("{:<35}: {}", "codes left", hashes.len());
    // @end
}
