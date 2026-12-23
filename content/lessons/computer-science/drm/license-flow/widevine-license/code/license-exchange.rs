// A toy license exchange: a device certificate chained to a vendor, a signed request with a nonce, a server that seals the key
// for one device, and a CDM that checks and opens it. This is a toy of our own, not the Widevine format (which is not public).
// The keys come from fixed seeds and the demo values are made up, so every run prints the same bytes. Real keys are random.
use openssl::hash::{hash, MessageDigest};
use openssl::pkey::{Id, PKey, Private};
use openssl::derive::Deriver;
use openssl::sign::{Signer, Verifier};
use openssl::symm::{decrypt_aead, encrypt, encrypt_aead, Cipher};

type Key = PKey<Private>;
type Reply = Result<Vec<u8>, &'static str>;

struct Device {
    id: Vec<u8>,
    sign: Key,
    enc: Key,
    cert: Vec<u8>,
}

const KEY_ID: &str = "7c745cac571cf7d74128e25c83c9a84e";
const CONTENT_KEY: &str = "8a2f2a112c8b2bb32350df1dc6e93ae1";
const IV: &str = "f0e1d2c3b4a59687";
const FILM: &[u8] = b"Lighthouse, frame 1";
const LAST_DAY: u32 = 7; // the policy in the license: play until day 7
const TOKENS: [&str; 2] = ["alice-token", "bob-token"]; // what the site's own backend accepts as signed in
const REVOKED: [&[u8]; 1] = [b"oldlap01"]; // the server's revocation list

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn cat(parts: &[&[u8]]) -> Vec<u8> {
    parts.concat()
}
fn sha(data: &[u8]) -> Vec<u8> {
    hash(MessageDigest::sha256(), data).unwrap().to_vec()
}
fn nonce(n: u32) -> Vec<u8> {
    sha(format!("nonce {}", n).as_bytes())[..16].to_vec() // a real device uses 16 random bytes; fixed here so the output repeats
}
fn hmac(key: &[u8], data: &[u8]) -> Vec<u8> {
    let k = PKey::hmac(key).unwrap();
    let mut s = Signer::new(MessageDigest::sha256(), &k).unwrap();
    s.update(data).unwrap();
    s.sign_to_vec().unwrap()
}

// @step keys
fn ed_pair(seed: &[u8]) -> Key {
    PKey::private_key_from_raw_bytes(seed, Id::ED25519).unwrap() // @note Ed25519 signs. The same 32-byte seed always gives the same key pair.
}
fn x_pair(seed: &[u8]) -> Key {
    PKey::private_key_from_raw_bytes(seed, Id::X25519).unwrap() // @note X25519 agrees on a shared secret with someone else's public key.
}
fn sign(k: &Key, tag: &[u8], body: &[u8]) -> Vec<u8> {
    Signer::new_without_digest(k).unwrap().sign_oneshot_to_vec(&cat(&[tag, body])).unwrap()
}

fn make_device(name: &str, issuer: &Key) -> Device {
    let (s, e) = (ed_pair(&sha(format!("{} sign", name).as_bytes())), x_pair(&sha(format!("{} enc", name).as_bytes())));
    let body = cat(&[name.as_bytes(), &s.raw_public_key().unwrap(), &e.raw_public_key().unwrap()]); // @note The certificate body: an 8-byte device ID and the two public keys. 72 bytes.
    let cert = cat(&[&body, &sign(issuer, b"cert:", &body)]); // @note The vendor signs the body. That signature is the link of the chain.
    Device { id: name.as_bytes().to_vec(), sign: s, enc: e, cert }
}
// @end

// @step request
fn make_request(dev: &Device, key_id: &[u8], n: &[u8], signer: &Key) -> Vec<u8> {
    let body = cat(&[key_id, n, &dev.cert]); // @note The key ID from the pssh, a fresh nonce and the device certificate: 16 + 16 + 136 bytes.
    cat(&[&body, &sign(signer, b"requ:", &body)]) // @note The device signs all of it, so nothing can be changed on the way.
}
// @end

fn verify(pub_key: &[u8], tag: &[u8], body: &[u8], sig: &[u8]) -> bool {
    let k = PKey::public_key_from_raw_bytes(pub_key, Id::ED25519).unwrap();
    let mut v = Verifier::new_without_digest(&k).unwrap();
    v.verify_oneshot(sig, &cat(&[tag, body])).unwrap_or(false)
}

fn shared(k: &Key, peer: &[u8]) -> Vec<u8> {
    let p = PKey::public_key_from_raw_bytes(peer, Id::X25519).unwrap();
    let mut d = Deriver::new(k).unwrap();
    d.set_peer(&p).unwrap();
    d.derive_to_vec().unwrap()
}

fn derive(secret: &[u8], n: &[u8], eph: &[u8], enc_pub: &[u8]) -> Vec<u8> {
    // HKDF (RFC 5869) with one output block: 28 bytes are 16 bytes of AES key, then a 12-byte GCM nonce.
    let prk = hmac(n, secret);
    hmac(&prk, &cat(&[b"toy-lic", eph, enc_pub, &[1]]))[..28].to_vec()
}

// @step server
fn handle(seen: &mut Vec<Vec<u8>>, token: &str, req: &[u8], keys: &Keys) -> Reply {
    if !TOKENS.contains(&token) {
        return Err("not signed in"); // @note The site's own backend checks the viewer, then forwards the request bytes unread.
    }
    issue(seen, req, keys)
}

fn issue(seen: &mut Vec<Vec<u8>>, req: &[u8], keys: &Keys) -> Reply {
    if req.len() != 232 {
        return Err("malformed request");
    }
    let cert = &req[32..168];
    let body = &cert[..72];
    if !verify(&keys.vendor, b"cert:", body, &cert[72..]) {
        return Err("certificate not signed by the vendor"); // @note The chain check: does the vendor's signature on the certificate hold?
    }
    if REVOKED.contains(&&body[..8]) {
        return Err("device revoked"); // @note A device known to be broken is refused even though its certificate is genuine.
    }
    if !verify(&body[8..40], b"requ:", &req[..168], &req[168..]) {
        return Err("bad request signature"); // @note The request was signed with the key in the certificate: whoever sent it holds that key.
    }
    if req[..16] != unhex(KEY_ID)[..] {
        return Err("unknown key ID");
    }
    let n = &req[16..32];
    if seen.iter().any(|s| s == n) {
        return Err("nonce already used"); // @note A request seen before is a copy. Remember a nonce only after every check above has passed.
    }
    seen.push(n.to_vec());
    let eph = x_pair(&sha(&cat(&[b"ephemeral", n]))); // @note A one-time key pair for this response. Fixed here for repeatable output; real servers use a random one.
    let eph_pub = eph.raw_public_key().unwrap();
    let okm = derive(&shared(&eph, &body[40..72]), n, &eph_pub, &body[40..72]); // @note The shared secret only this device can also work out.
    let plain = cat(&[&unhex(KEY_ID), &unhex(CONTENT_KEY), &LAST_DAY.to_be_bytes()]); // @note The license: key ID, content key and the policy (the last day).
    let mut tag = [0u8; 16];
    let ct = encrypt_aead(Cipher::aes_128_gcm(), &okm[..16], Some(&okm[16..]), &cat(&[n, &body[..8]]), &plain, &mut tag).unwrap(); // @note AES-GCM seals it. The nonce and device ID are authenticated but not hidden.
    let head = cat(&[n, &eph_pub, &ct, &tag]);
    Ok(cat(&[&head, &sign(&keys.server, b"resp:", &head)])) // @note The server signs the whole response, so the CDM can tell it is genuine.
}
// @end

// @step cdm
fn open_license(dev: &Device, outstanding: &[u8], resp: &[u8], today: u32, check_nonce: bool, keys: &Keys) -> Reply {
    if resp.len() != 164 {
        return Err("malformed response");
    }
    let (n, eph, sealed) = (&resp[..16], &resp[16..48], &resp[48..100]);
    if check_nonce && n != outstanding {
        return Err("response is for a different request"); // @note The CDM only accepts an answer to the request it made itself.
    }
    if !verify(&keys.server_pub, b"resp:", &resp[..100], &resp[100..]) {
        return Err("bad server signature"); // @note The server's public key is built into the CDM.
    }
    let enc_pub = dev.enc.raw_public_key().unwrap();
    let okm = derive(&shared(&dev.enc, eph), n, eph, &enc_pub); // @note Only this device's private key gives the same secret.
    let plain = decrypt_aead(Cipher::aes_128_gcm(), &okm[..16], Some(&okm[16..]), &cat(&[n, &dev.id]), &sealed[..36], &sealed[36..])
        .map_err(|_| "license cannot be opened")?; // @note A wrong device, or any changed byte, fails the GCM tag.
    if today > u32::from_be_bytes(plain[32..36].try_into().unwrap()) {
        return Err("license expired"); // @note The CDM enforces the policy, not the page.
    }
    Ok(plain[16..32].to_vec()) // @note The key stays inside the CDM. In this toy that is only a promise.
}
// @end

struct Keys {
    vendor: Vec<u8>,
    server: Key,
    server_pub: Vec<u8>,
}

fn ctr(key: &[u8], data: &[u8]) -> Vec<u8> {
    encrypt(Cipher::aes_128_ctr(), key, Some(&cat(&[&unhex(IV), &[0u8; 8]])), data).unwrap()
}

fn result(r: Reply, film_ct: &[u8]) -> String {
    match r {
        Ok(key) => format!("plays \"{}\"", String::from_utf8(ctr(&key, film_ct)).unwrap()),
        Err(why) => format!("refused, {}", why),
    }
}

fn show(label: &str, text: &str) {
    println!("{:<36}: {}", label, text);
}

fn flip(b: &[u8], at: usize) -> Vec<u8> {
    let mut c = b.to_vec();
    c[at] ^= 1;
    c
}

fn main() {
    let vendor = ed_pair(&sha(b"toy vendor ca"));
    let rogue = ed_pair(&sha(b"toy rogue ca"));
    let server = ed_pair(&sha(b"toy license server"));
    let keys = Keys { vendor: vendor.raw_public_key().unwrap(), server_pub: server.raw_public_key().unwrap(), server };
    let (alice, bob) = (make_device("alice-01", &vendor), make_device("bobtv-01", &vendor));
    let (old, mallory) = (make_device("oldlap01", &vendor), make_device("mallory1", &rogue));
    let (kid, ck) = (unhex(KEY_ID), unhex(CONTENT_KEY));
    let film_ct = ctr(&ck, FILM);
    let r = |x: Reply| result(x, &film_ct);

    // Send a request through the proxy and server, optionally change the response, and hand it to a device's CDM.
    let through = |seen: Vec<Vec<u8>>, dev: &Device, outstanding: &[u8], req: &[u8], token: &str, tamper: Option<&dyn Fn(&[u8]) -> Vec<u8>>| {
        let mut seen = seen;
        match handle(&mut seen, token, req, &keys) {
            Err(why) => r(Err(why)),
            Ok(resp) => {
                let resp = tamper.map_or(resp.clone(), |t| t(&resp));
                r(open_license(dev, outstanding, &resp, 3, true, &keys))
            }
        }
    };

    let req = make_request(&alice, &kid, &nonce(1), &alice.sign);
    let resp = handle(&mut vec![], "alice-token", &req, &keys).unwrap();
    show("request from alice-01", &format!("{} bytes, sha-256 starts {}", req.len(), &hex(&sha(&req))[..16]));
    show("license response", &format!("{} bytes, sha-256 starts {}", resp.len(), &hex(&sha(&resp))[..16]));
    let seen_by_page = cat(&[&req, &resp]); // the page sees both messages
    show("key bytes visible to the page", if seen_by_page.windows(16).any(|w| w == &ck[..]) { "yes" } else { "no" });
    for day in [3, 9] {
        show(&format!("alice-01, day {}", day), &r(open_license(&alice, &nonce(1), &resp, day, true, &keys)));
    }
    show("no sign-in at the proxy", &through(vec![], &alice, &nonce(1), &req, "", None));
    show("replayed request", &through(vec![nonce(1)], &bob, &nonce(60), &req, "bob-token", None));
    show("unknown device, rogue vendor", &through(vec![], &mallory, &nonce(2), &make_request(&mallory, &kid, &nonce(2), &mallory.sign), "bob-token", None));
    show("alice-01 certificate, bobtv-01 key", &through(vec![], &bob, &nonce(3), &make_request(&alice, &kid, &nonce(3), &bob.sign), "bob-token", None));
    show("revoked device oldlap01", &through(vec![], &old, &nonce(4), &make_request(&old, &kid, &nonce(4), &old.sign), "alice-token", None));
    show("request edited in transit", &r(handle(&mut vec![], "alice-token", &flip(&req, 3), &keys)));
    show("unknown key ID", &r(handle(&mut vec![], "bob-token", &make_request(&bob, &unhex("11112222333344445555666677778888"), &nonce(5), &bob.sign), &keys)));
    show("response edited in transit", &through(vec![], &alice, &nonce(1), &req, "alice-token", Some(&|x| flip(x, 60))));
    show("old response replayed", &through(vec![nonce(1)], &alice, &nonce(2), &make_request(&alice, &kid, &nonce(2), &alice.sign), "alice-token", Some(&|_| resp.clone())));
    show("alice-01 response on bobtv-01", &through(vec![], &bob, &nonce(60), &req, "alice-token", None));
    show("same, nonce check skipped", &r(open_license(&bob, &nonce(1), &resp, 3, false, &keys)));
}
