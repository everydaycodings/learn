// A toy license server that reads a device's security level from a vendor-signed certificate and grants keys per level and per
// screen cable (HDCP). A toy of our own: real certificate formats and policies are not public. Keys come from fixed seeds, so every run prints the same text.
use openssl::hash::{hash, MessageDigest};
use openssl::pkey::{Id, PKey, Private};
use openssl::sign::{Signer, Verifier};

type Key = PKey<Private>;

struct Device {
    key: Key,
    cert: Vec<u8>,
}

const KEY_ID: &str = "7c745cac571cf7d74128e25c83c9a84e";
const OTHER_KEY_ID: &str = "11112222333344445555666677778888";
const HDCP_NAME: [&str; 4] = ["none", "1.4", "2.2", "2.3"];
const REVOKED_MODELS: [&str; 1] = ["oldtv-x1"]; // a whole model: every device built like it
const REVOKED_DEVICES: [&str; 1] = ["bobtv-02"]; // one single device

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn cat(parts: &[&[u8]]) -> Vec<u8> {
    parts.concat()
}
fn pair(seed_text: &str) -> Key {
    let seed = hash(MessageDigest::sha256(), seed_text.as_bytes()).unwrap();
    PKey::private_key_from_raw_bytes(&seed, Id::ED25519).unwrap()
}
fn sign(k: &Key, tag: &[u8], body: &[u8]) -> Vec<u8> {
    Signer::new_without_digest(k).unwrap().sign_oneshot_to_vec(&cat(&[tag, body])).unwrap()
}
fn verify(pub_key: &[u8], tag: &[u8], body: &[u8], sig: &[u8]) -> bool {
    let k = PKey::public_key_from_raw_bytes(pub_key, Id::ED25519).unwrap();
    let mut v = Verifier::new_without_digest(&k).unwrap();
    v.verify_oneshot(sig, &cat(&[tag, body])).unwrap_or(false)
}

// @step certificate
fn make_device(model: &str, id: &str, level: &str, issuer: &Key) -> Device {
    let key = pair(&format!("{} sign", id));
    let body = cat(&[model.as_bytes(), id.as_bytes(), level.as_bytes(), &key.raw_public_key().unwrap()]); // @note The certificate body: 8-byte model, 8-byte device ID, one level character ("1" or "3") and the device's public key. 49 bytes.
    let cert = cat(&[&body, &sign(issuer, b"cert:", &body)]); // @note The vendor signs the body. The level is inside what is signed, so it cannot be changed afterwards.
    Device { key, cert }
}
// @end

// @step request
fn make_request(dev: &Device, key_id: &str, hdcp: &str, signer: &Key) -> Vec<u8> {
    let body = cat(&[&unhex(key_id), hdcp.as_bytes(), &dev.cert]); // @note The key ID, the HDCP version the CDM reports for the screen cable ("0" none, "1" 1.4, "2" 2.2, "3" 2.3) and the certificate. 130 bytes.
    cat(&[&body, &sign(signer, b"requ:", &body)]) // @note The device signs all of it. Only the holder of the device key can make this signature.
}
// @end

// @step decide
fn decide(vendor_pub: &[u8], req: &[u8], _claimed: &str) -> String { // _claimed is whatever the page wrote beside the request, such as "level=L1". It is never read.
    if req.len() != 194 {
        return "refused: bad request length".into();
    }
    let (body, cert) = (&req[..130], &req[17..130]);
    if !verify(vendor_pub, b"cert:", &cert[..49], &cert[49..]) { // @note The chain check: did the vendor sign this certificate, level byte included?
        return "refused: certificate not signed by the vendor".into();
    }
    if !verify(&cert[17..49], b"requ:", body, &req[130..]) { // @note The request was signed with the key in the certificate.
        return "refused: bad request signature".into();
    }
    let (model, id, level) = (String::from_utf8_lossy(&cert[..8]), String::from_utf8_lossy(&cert[8..16]), cert[16] as char);
    if REVOKED_MODELS.contains(&&*model) { // @note Revoke a model and every device of it is refused.
        return "refused: model revoked".into();
    }
    if REVOKED_DEVICES.contains(&&*id) { // @note Or revoke one device and its siblings still work.
        return "refused: device revoked".into();
    }
    if level != '1' && level != '3' { // @note A level this server does not know is refused, even when the vendor signed it.
        return "refused: unknown level".into();
    }
    if hex(&req[..16]) != KEY_ID {
        return "refused: unknown key ID".into();
    }
    let hdcp = req[16] as i32 - 48;
    if !(0..=3).contains(&hdcp) {
        return "refused: unknown HDCP value".into();
    }
    let mut tracks = vec!["sd"]; // @note Every level gets standard definition.
    if level == '1' && hdcp >= 1 {
        tracks.push("hd"); // @note High definition: hardware-backed (L1) and at least HDCP 1.4 on the cable.
    }
    if level == '1' && hdcp >= 2 {
        tracks.push("uhd"); // @note 4K: hardware-backed (L1) and at least HDCP 2.2. A software device could report any HDCP value, so its report is not trusted for this.
    }
    format!("ok: level=L{} hdcp={} tracks={}", level, HDCP_NAME[hdcp as usize], tracks.join(","))
}
// @end

fn edited(req: &[u8], at: usize, to: u8) -> Vec<u8> {
    let mut b = req.to_vec();
    b[at] = to;
    b
}

fn main() {
    let (vendor, rogue) = (pair("toy vendor ca"), pair("toy rogue ca"));
    let vp = vendor.raw_public_key().unwrap();
    let phone = make_device("phone-a1", "alice-01", "1", &vendor);
    let tv = make_device("tv4k-b02", "bobtv-01", "1", &vendor);
    let tv_revoked = make_device("tv4k-b02", "bobtv-02", "1", &vendor);
    let old_tv = make_device("oldtv-x1", "oldtv-01", "1", &vendor);
    let laptop = make_device("lapsoft1", "lap-0001", "3", &vendor);
    let rogue_phone = make_device("phone-a1", "rogue-01", "1", &rogue);
    let odd_level = make_device("phone-a1", "odd-0001", "9", &vendor);
    let req = |d: &Device, kid: &str, hdcp: &str| make_request(d, kid, hdcp, &d.key);
    let d = |r: Vec<u8>, claimed: &str| decide(&vp, &r, claimed);
    let cases: Vec<(&str, String)> = vec![
        ("alice phone, L1, HDCP 2.2", d(req(&phone, KEY_ID, "2"), "")),
        ("alice phone, L1, HDCP 1.4", d(req(&phone, KEY_ID, "1"), "")),
        ("alice phone, L1, no HDCP", d(req(&phone, KEY_ID, "0"), "")),
        ("bob tv, L1, HDCP 2.3", d(req(&tv, KEY_ID, "3"), "")),
        ("laptop, L3, HDCP 2.3", d(req(&laptop, KEY_ID, "3"), "")),
        ("laptop, page claims level=L1", d(req(&laptop, KEY_ID, "3"), "level=L1")),
        ("laptop certificate, level edited 3 to 1", d(edited(&req(&laptop, KEY_ID, "3"), 33, b'1'), "")),
        ("phone request, HDCP edited 1.4 to 2.2", d(edited(&req(&phone, KEY_ID, "1"), 16, b'2'), "")),
        ("phone certificate from a rogue vendor", d(req(&rogue_phone, KEY_ID, "2"), "")),
        ("revoked model oldtv-x1", d(req(&old_tv, KEY_ID, "2"), "")),
        ("revoked device bobtv-02, same model as tv", d(req(&tv_revoked, KEY_ID, "2"), "")),
        ("vendor-signed certificate with level 9", d(req(&odd_level, KEY_ID, "2"), "")),
        ("signed request with HDCP value 9", d(req(&phone, KEY_ID, "9"), "")),
        ("unknown key ID", d(req(&phone, OTHER_KEY_ID, "2"), "")),
        ("request cut by one byte", d(req(&phone, KEY_ID, "2")[1..].to_vec(), "")),
        ("empty request", d(vec![], "")),
    ];
    for (label, result) in cases {
        println!("{:<42}: {}", label, result);
    }
}
