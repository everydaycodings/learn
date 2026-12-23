// A toy DRM loop: encrypt a film once, a license server that wraps the content key for one device, and a CDM that unwraps it.
// This is a toy of our own. Real license formats differ, and some are not public. The keys are made-up demo values.
// The openssl crate supplies AES counter mode and AES key wrap (RFC 3394).
// Cargo.toml:  openssl = "=0.10.83"
use openssl::aes::{unwrap_key, wrap_key, AesKey};
use openssl::symm::{encrypt, Cipher};

const KEY_ID: &str = "7c745cac571cf7d74128e25c83c9a84e";
const RENTAL_ENDS: u64 = 7; // the last day a license lets the film play

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}
fn tohex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
// the license server knows each device's secret key
fn device_key(name: &str) -> Option<Vec<u8>> {
    match name {
        "alice-phone" => Some(unhex("0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6")),
        "bob-tv" => Some(unhex("9f8e7d6c5b4a39281706f5e4d3c2b1a0")),
        _ => None,
    }
}
// who has paid for which key ID
fn entitled(user: &str, key_id: &str) -> bool {
    user == "alice" && key_id == KEY_ID
}

// @step film
fn ctr(key: &[u8], iv: &[u8], data: &[u8]) -> Vec<u8> {
    let counter = [iv, &[0u8; 8]].concat(); // @note The counter block is the 8-byte IV, then an 8-byte counter that starts at 0.
    encrypt(Cipher::aes_128_ctr(), key, Some(&counter), data).unwrap() // @note Counter mode makes a stream of bytes and XORs it with the data. Running it again with the same key and IV undoes it.
}
// @end

fn wrap(kek: &[u8], data: &[u8]) -> Vec<u8> {
    let mut out = vec![0u8; data.len() + 8];
    wrap_key(&AesKey::new_encrypt(kek).unwrap(), None, &mut out, data).unwrap();
    out
}
// None when the 8-byte check fails: a wrong key, an edited license, or the wrong length.
fn unwrap(kek: &[u8], data: &[u8]) -> Option<Vec<u8>> {
    if data.len() < 24 || data.len() % 8 != 0 {
        return None;
    }
    let mut out = vec![0u8; data.len() - 8];
    unwrap_key(&AesKey::new_decrypt(kek).unwrap(), None, &mut out, data).ok()?;
    Some(out)
}

// @step server
fn issue_license(user: &str, device: &str, key_id: &str) -> Result<Vec<u8>, &'static str> {
    if !entitled(user, key_id) {
        return Err("not entitled"); // @note Entitlement comes first: no payment, no license, whatever the device.
    }
    let dk = device_key(device).ok_or("unknown device")?; // @note A key can only be wrapped for a device the server knows a secret for.
    let payload = [unhex("8a2f2a112c8b2bb32350df1dc6e93ae1"), RENTAL_ENDS.to_be_bytes().to_vec()].concat(); // @note The rule travels inside the wrapped data, so editing it breaks the check.
    Ok(wrap(&dk, &payload)) // @note AES key wrap (RFC 3394): 24 bytes in, 32 bytes out. Only the device key opens it.
}
// @end

// @step cdm
fn cdm_open(device_key: &[u8], license: &[u8], today: u64) -> Result<Vec<u8>, &'static str> {
    let payload = unwrap(device_key, license).ok_or("unwrap check failed")?; // @note Unwrap checks an 8-byte value on the way out. A wrong key or an edited license fails here.
    if today > u64::from_be_bytes(payload[16..24].try_into().unwrap()) {
        return Err("license expired"); // @note The CDM, not the player, enforces the rule.
    }
    Ok(payload[..16].to_vec()) // @note The content key stays inside the CDM. In this toy that is only a promise; real CDMs get help from the system.
}
// @end

// @step play
fn play(user: &str, device: &str, today: u64, film: &[u8], cdm_device: &str) -> String {
    let result = issue_license(user, device, KEY_ID) // @note The player found the key ID in the file and asks the server for a license.
        .and_then(|license| cdm_open(&device_key(cdm_device).unwrap(), &license, today));
    match result {
        Ok(key) => format!("plays \"{}\"", String::from_utf8(ctr(&key, &unhex("f0e1d2c3b4a59687"), film)).unwrap()), // @note The CDM decrypts and the screen shows the frames.
        Err(why) => format!("refused, {}", why),
    }
}
// @end

fn show(label: &str, text: &str) {
    println!("{:<24}: {}", label, text);
}

fn main() {
    let iv = unhex("f0e1d2c3b4a59687");
    let kek: Vec<u8> = (0..16).collect();
    show("key wrap test", &tohex(&wrap(&kek, &unhex("00112233445566778899aabbccddeeff")))); // RFC 3394 section 4.1
    let film = ctr(&unhex("8a2f2a112c8b2bb32350df1dc6e93ae1"), &iv, b"Lighthouse, frame 1");
    show("key ID", KEY_ID);
    show("encrypted film", &tohex(&film));
    let lic = issue_license("alice", "alice-phone", KEY_ID).unwrap();
    show("alice, phone (license)", &format!("{} bytes {}", lic.len(), tohex(&lic)));
    show("alice, phone", &play("alice", "alice-phone", 3, &film, "alice-phone"));
    show("mallory, phone", &play("mallory", "alice-phone", 3, &film, "alice-phone"));
    show("alice, old laptop", &play("alice", "old-laptop", 3, &film, "alice-phone"));
    show("copy on bob's tv", &play("alice", "alice-phone", 3, &film, "bob-tv"));
    show("alice, phone, day 9", &play("alice", "alice-phone", 9, &film, "alice-phone"));

    // @step limit
    let holder = unwrap(&device_key("alice-phone").unwrap(), &lic).unwrap()[..16].to_vec(); // @note Anyone who holds the device key can do exactly what the CDM does.
    show("device key holder", &format!("{} plays \"{}\"", tohex(&holder), String::from_utf8(ctr(&holder, &iv, &film)).unwrap()));
    // @end
}
