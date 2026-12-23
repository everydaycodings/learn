// A server checking a passkey sign-in, with the p256, sha2 and serde_json crates (the standard library has none of them).
// The data is real: Alice's laptop key is the RFC 6979 A.2.5 test key (never use it), and the bytes below were signed with it. A real server gets them from the browser.
use p256::ecdsa::{signature::Verifier, Signature, VerifyingKey};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::HashSet;

const RP_ID: &str = "example.com";
const ORIGINS: [&str; 1] = ["https://login.example.com"];
const LIFE: i64 = 120; // a challenge is good for two minutes
const ISSUED_AT: i64 = 1000;
const ALICE_HANDLE: &str = "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650";
const BOB_HANDLE: &str = "b79572d09e39423e2911f8b0df89da2a309de66b53ff0bd1d4ad94aca6ecbb4041a67067463fbd63001591673c58c9096f273e382fa21905c18bf29cf466b054";

#[derive(Clone)]
struct Cred { name: &'static str, account: &'static str, id: &'static str, counter: u32, be: u8, pubkey: &'static str }
// what we stored at registration: id, public key, last counter, backup eligible
const CREDS: [Cred; 3] = [
    Cred { name: "Alice's laptop", account: "alice", id: "98ae178307cf96da4d8b9b83d8a0d77b", counter: 7, be: 0, pubkey: "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299" },
    Cred { name: "Alice's phone", account: "alice", id: "2119a84fb7add84888dd4736502b8b1e", counter: 0, be: 1, pubkey: "0478e5d7ab7643e980345c1378cc0c2ae8696340f3839aea8655d134c8f646c3852955cd5d192342eb38c07682c84583abbe283cc60767bf590860d0c5add55789" },
    Cred { name: "Bob's laptop", account: "bob", id: "b00d29a939ffa28c4d8b557dadf732d4", counter: 3, be: 0, pubkey: "04bb6c563a3e27dc1f028d6915905d77e4c269c3f2498fd9151ff8bee81c54bf0f654579be306baac8370e60eadd92b048a2ad4e8fb365bd739d8fd462a2ae3af5" },
];
// issued by this server, one per sign-in page, for sessions s1 to s3
const CHALLENGES: [(&str, &str); 3] = [
    ("gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk", "s1"),
    ("LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28", "s2"),
    ("cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ", "s3"),
];
const CLIENT: &str = r#"{"type":"webauthn.get","challenge":"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk","origin":"https://login.example.com","crossOrigin":false}"#;
const AUTH: &str = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000008";
const SIG: &str = "3044022009582e56bc24e586c60b11038b6b896c00cb4511ece3d8f9864f4816d1f2f25c02204ec83cc72bd1fed2641607db14cec447f811e4d033fdcd2722183ebc36b59a41";
const CLIENT_B: &str = r#"{"type":"webauthn.get","challenge":"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28","origin":"https://login.example.com","crossOrigin":false}"#;
const AUTH_B: &str = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000003";
const SIG_B: &str = "304402204bc230a358a1ef962523b92e027c3bca29bcc466fd8ec441d9626e01c410846d0220225c91836a7b13e6c08b637d40051cb6a2dfcf77675ecc669deb90ce05caba72";
const CLIENT_C: &str = r#"{"type":"webauthn.get","challenge":"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ","origin":"https://login.example.com","crossOrigin":false}"#;
const AUTH_C: &str = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19471d00000000";
const SIG_C: &str = "3044022076577f2d6687e709b253a670b9e55e1e8bfa40594d266cad2e36586e7adc64c0022054178e2dfd4542bbadc910a3e441e59916d59c1145dda3566f142efbc4780286";

struct Server { creds: Vec<Cred>, used: HashSet<String> }
type Line = (&'static str, bool, String);

fn new_server(laptop_counter: u32) -> Server {
    let mut creds = CREDS.to_vec();
    creds[0].counter = laptop_counter;
    Server { creds, used: HashSet::new() }
}
fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}
fn tohex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn sha256(b: &[u8]) -> Vec<u8> {
    Sha256::digest(b).to_vec()
}

fn verify(srv: &mut Server, session: &str, now: i64, cred_id: &[u8], handle: Option<&[u8]>, client: &str, auth: &[u8], sig: &[u8]) -> Vec<Line> {
    let mut lines: Vec<Line> = vec![];

    // @step lookup
    let Some(idx) = srv.creds.iter().position(|c| c.id == tohex(cred_id)) else {
        lines.push(("credential", false, "unknown credential id".into()));
        return lines;
    };
    lines.push(("credential", true, format!("found: {}", srv.creds[idx].name)));
    let Some(handle) = handle else { // @note The user was not named before the sign-in, so the answer must say who the passkey belongs to. A passkey with no user handle cannot be used this way.
        lines.push(("user handle", false, "no user handle in the response".into()));
        return lines;
    };
    let account = srv.creds[idx].account;
    let want = if account == "alice" { ALICE_HANDLE } else { BOB_HANDLE };
    if tohex(handle) != want { // @note The handle must belong to the same account as the credential id. Otherwise one account's passkey could be used to claim another account.
        lines.push(("user handle", false, "handle does not match the credential's account".into()));
        return lines;
    }
    lines.push(("user handle", true, format!("maps to {}", account)));
    // @end

    // @step parse
    let c: Value = serde_json::from_str(client).unwrap_or(Value::Null);
    if !c.is_object() || auth.len() < 37 { // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
        lines.push(("format", false, "client data is not JSON or authenticator data is under 37 bytes".into()));
        return lines;
    }
    let flags = auth[32];
    let counter = u32::from_be_bytes([auth[33], auth[34], auth[35], auth[36]]); // @note The counter is four bytes, big-endian: the most significant byte first.
    // @end

    // @step challenge
    let kind = c["type"].as_str().unwrap_or("null");
    lines.push(("type", kind == "webauthn.get", format!("\"{}\"", kind)));
    if kind != "webauthn.get" {
        return lines;
    }
    let chal = c["challenge"].as_str().unwrap_or("");
    let issued_to = CHALLENGES.iter().find(|(v, _)| *v == chal).map(|(_, s)| *s); // @note Only a challenge this server issued, for this browser's session, counts. The table is ours, not the client's.
    let used = srv.used.contains(chal);
    if issued_to == Some(session) {
        srv.used.insert(chal.to_string()); // @note Burn the challenge on first sight, even if a later check fails. A challenge works once.
    }
    let age = now - ISSUED_AT;
    let (ok, detail) = match issued_to {
        None => (false, "not one we issued".to_string()),
        Some(s) if s != session => (false, "issued to another session".to_string()),
        _ if used => (false, "already used".to_string()),
        _ if age >= LIFE => (false, format!("expired ({} s old, limit {})", age, LIFE)),
        _ => (true, format!("issued {} s ago, first use", age)),
    };
    lines.push(("challenge", ok, detail));
    if !ok {
        return lines;
    }
    // @end

    // @step origin
    let origin = c["origin"].as_str().unwrap_or("null");
    let allowed = ORIGINS.contains(&origin) && c["crossOrigin"] != true; // @note An exact match against our own list. Never starts_with, ends_with or contains: https://login.example.com.evil.test starts with the right text. https://app.example.com has the right RP ID but is not on the list either.
    lines.push(("origin", allowed, if allowed { origin.to_string() } else { format!("{} is not on our list", origin) }));
    if !allowed {
        return lines;
    }
    // @end

    // @step site
    let right_site = auth[..32] == sha256(RP_ID.as_bytes())[..]; // @note The first 32 bytes must be the SHA-256 of our own RP ID.
    lines.push(("rpIdHash", right_site, if right_site { format!("SHA-256 of {}", RP_ID) } else { "hash of another site".to_string() }));
    if !right_site {
        return lines;
    }
    // @end

    // @step flags
    let bad = if flags & 0x01 == 0 { Some("user not present (UP=0)") } // @note Bit 0, UP: someone touched the device.
    else if flags & 0x04 == 0 { Some("user not verified (UV=0)") } // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We required it in the options, so we require it here.
    else if flags & 0x10 != 0 && flags & 0x08 == 0 { Some("BS=1 but BE=0: impossible") } // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, backup eligible) is set.
    else if (flags >> 3) & 1 != srv.creds[idx].be { Some("BE differs from the stored value") } // @note Backup eligibility is fixed when the passkey is made. If it changes, this is not the passkey we stored.
    else { None };
    if let Some(why) = bad {
        lines.push(("flags", false, why.to_string()));
        return lines;
    }
    lines.push(("flags", true, format!("UP={} UV={} BE={}", flags & 1, (flags >> 2) & 1, (flags >> 3) & 1)));
    // @end

    // @step signature
    let signed = [auth, &sha256(client.as_bytes())].concat(); // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
    let good = VerifyingKey::from_sec1_bytes(&unhex(srv.creds[idx].pubkey)) // @note from_sec1_bytes checks that the point is on the curve. The verify call hashes `signed` with SHA-256 itself.
        .ok()
        .zip(Signature::from_der(sig).ok()) // @note from_der refuses a malformed signature, so an empty one never reaches verify.
        .map_or(false, |(key, s)| key.verify(&signed, &s).is_ok());
    lines.push(("signature", good, if good { format!("valid over {} bytes", signed.len()) } else { "bad signature".to_string() }));
    if !good {
        return lines;
    }
    // @end

    // @step counter
    let stored = srv.creds[idx].counter;
    let detail = if stored == 0 && counter == 0 { "0 and 0: this passkey keeps no count".to_string() } // @note Many synced passkeys always send 0. Both zero means this passkey keeps no count, which is normal.
    else if counter > stored { format!("{} -> {}", stored, counter) }
    else { format!("went back: stored {}, got {}; accepted and flagged", stored, counter) }; // @note Not higher: a signal, not proof. The passkey may be copied, broken, or two sign-ins raced. We accept the sign-in, flag it, and keep the highest value seen.
    lines.push(("counter", true, detail));
    srv.creds[idx].counter = stored.max(counter);
    lines
    // @end
}

fn verdict(lines: &[Line]) -> String {
    let (_, ok, detail) = lines.last().unwrap();
    if !ok { format!("rejected: {}", detail) } else if detail.contains("flagged") { "accepted, flagged".into() } else { "accepted".into() }
}
fn show((name, ok, detail): &Line) -> String {
    format!("  {:<12} {} {}", name, if *ok { "ok  " } else { "FAIL" }, detail)
}

fn main() {
    // @step cases
    let (a_id, handle_a, handle_b) = (unhex(CREDS[0].id), unhex(ALICE_HANDLE), unhex(BOB_HANDLE));
    let (auth, sig) = (unhex(AUTH), unhex(SIG));
    println!("== genuine sign-in");
    let mut srv = new_server(7);
    let first = verify(&mut srv, "s1", 1012, &a_id, Some(&handle_a), CLIENT, &auth, &sig);
    for l in &first {
        println!("{}", show(l));
    }
    println!("  => {}", verdict(&first));
    let mut flipped = sig.clone();
    *flipped.last_mut().unwrap() ^= 1;
    let mut other_site = auth.clone();
    other_site[0] ^= 1;
    let mut bad_id = a_id.clone();
    bad_id[0] ^= 1;
    let lookalike = CLIENT.replacen("https://login.example.com", "https://login.example.com.evil.test", 1);
    let app_origin = CLIENT.replacen("https://login.", "https://app.", 1);
    let (auth_b, sig_b, auth_c, sig_c, phone) = (unhex(AUTH_B), unhex(SIG_B), unhex(AUTH_C), unhex(SIG_C), unhex(CREDS[1].id));
    // each case: name, server (None means the one used above), session, time, credential id, handle, client data, auth data, signature
    type Case<'a> = (&'a str, Option<Server>, &'a str, i64, &'a [u8], Option<&'a [u8]>, &'a str, &'a [u8], &'a [u8]);
    let cases: Vec<Case> = vec![
        ("same answer again", None, "s1", 1012, &a_id, Some(&handle_a), CLIENT, &auth, &sig),
        ("lookalike origin", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), &lookalike, &auth, &sig),
        ("origin app.example.com", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), &app_origin, &auth, &sig),
        ("other site's hash", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), CLIENT, &other_site, &sig),
        ("another account's handle", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_b), CLIENT, &auth, &sig),
        ("no user handle", Some(new_server(7)), "s1", 1012, &a_id, None, CLIENT, &auth, &sig),
        ("unknown credential id", Some(new_server(7)), "s1", 1012, &bad_id, Some(&handle_a), CLIENT, &auth, &sig),
        ("challenge too old", Some(new_server(7)), "s1", 1130, &a_id, Some(&handle_a), CLIENT, &auth, &sig),
        ("challenge of another session", Some(new_server(7)), "s2", 1012, &a_id, Some(&handle_a), CLIENT, &auth, &sig),
        ("flipped signature", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), CLIENT, &auth, &flipped),
        ("empty signature", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), CLIENT, &auth, &[]),
        ("36-byte auth data", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), CLIENT, &auth[..36], &sig),
        ("empty client data", Some(new_server(7)), "s1", 1012, &a_id, Some(&handle_a), "", &auth, &sig),
        ("counter went back", Some(new_server(8)), "s2", 1012, &a_id, Some(&handle_a), CLIENT_B, &auth_b, &sig_b),
        ("synced passkey, counter 0", Some(new_server(7)), "s3", 1012, &phone, Some(&handle_a), CLIENT_C, &auth_c, &sig_c),
    ];
    for (name, own, session, now, id, handle, client, a, s) in cases {
        let lines = match own {
            Some(mut fresh) => verify(&mut fresh, session, now, id, handle, client, a, s),
            None => verify(&mut srv, session, now, id, handle, client, a, s),
        };
        let (last, ok, detail) = lines.last().unwrap();
        let tail = if *ok && *last == "counter" { format!("  [{}]", detail) } else { String::new() };
        println!("{:<28}: {}{}", name, verdict(&lines), tail);
    }
    // @end
}
