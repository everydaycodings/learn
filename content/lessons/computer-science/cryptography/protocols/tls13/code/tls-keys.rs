// Cargo.toml:  openssl = "=0.10.83"   (the OpenSSL library, called from Rust)
// TLS 1.3 key schedule, recomputed from the published trace in RFC 8448 section 3 ("Simple 1-RTT Handshake"). Run with: cargo run
use openssl::derive::Deriver;
use openssl::hash::{hash, MessageDigest};
use openssl::pkey::{Id, PKey};
use openssl::sign::Signer;
use openssl::symm::{decrypt_aead, Cipher};

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

// @step inputs
const CLIENT_PRIVATE: &str = "49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005"; // @note The client's X25519 private key from the RFC. A test value: never use it for anything real.
const SERVER_PUBLIC: &str = "c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f"; // @note The server's key share, read from its ServerHello.
const CLIENT_HELLO: &str = "010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001"; // @note The whole ClientHello message, 196 bytes, with its type and length at the front.
const SERVER_HELLO: &str = "020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304"; // @note The whole ServerHello, 90 bytes.
const HASH_TO_CERT_VERIFY: &str = "edb7725fa7a3473b031ec8ef65a2485493900138a2b91291407d7951a06110ed"; // @note SHA-256 of ClientHello through CertificateVerify. The server's Finished is a MAC over it.
const HASH_TO_SERVER_FINISHED: &str = "9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13"; // @note SHA-256 of ClientHello through the server's Finished, as printed in the RFC. The application keys come from it.
const RECORD: &str = "1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4"; // @note The first locked record the client sends after the handshake: 72 bytes.
// @end

// @step helpers
fn sha256(b: &[u8]) -> Vec<u8> {
    hash(MessageDigest::sha256(), b).unwrap().to_vec()
}

fn hmac256(key: &[u8], msg: &[u8]) -> Vec<u8> {
    let k = PKey::hmac(key).unwrap();
    let mut s = Signer::new(MessageDigest::sha256(), &k).unwrap();
    s.update(msg).unwrap();
    s.sign_to_vec().unwrap()
}

fn expand_label(secret: &[u8], label: &str, context: &[u8], length: usize) -> Vec<u8> {
    let full = [b"tls13 ".as_slice(), label.as_bytes()].concat();
    let mut info = vec![(length >> 8) as u8, length as u8, full.len() as u8]; // @note The HkdfLabel: the wanted length in two bytes, the label with "tls13 " in front, then the context, each with its own length byte.
    info.extend(&full);
    info.push(context.len() as u8);
    info.extend(context);
    info.push(1); // @note HKDF-Expand for 32 bytes or fewer is a single HMAC over info plus the counter byte 1. Enough for everything here.
    hmac256(secret, &info)[..length].to_vec()
}

fn derive_secret(secret: &[u8], label: &str, transcript_hash: &[u8]) -> Vec<u8> {
    expand_label(secret, label, transcript_hash, 32) // @note Derive-Secret is Expand-Label with the transcript hash as the context.
}
// @end

fn main() {
    let (hello_c, hello_s) = (unhex(CLIENT_HELLO), unhex(SERVER_HELLO));
    // @step shared
    let private = PKey::private_key_from_raw_bytes(&unhex(CLIENT_PRIVATE), Id::X25519).unwrap();
    let peer = PKey::public_key_from_raw_bytes(&unhex(SERVER_PUBLIC), Id::X25519).unwrap();
    let mut deriver = Deriver::new(&private).unwrap();
    deriver.set_peer(&peer).unwrap();
    let shared = deriver.derive_to_vec().unwrap();
    println!("shared: {}", hex(&shared)); // @note The same 32 bytes the server gets from its private key and the client's key share.
    // @end

    // @step handshake
    let empty = sha256(b"");
    let early = hmac256(&[0; 32], &[0; 32]); // @note Extract with no pre-shared key: HMAC(salt = 32 zero bytes, input = 32 zero bytes).
    let handshake = hmac256(&derive_secret(&early, "derived", &empty), &shared); // @note The shared secret enters here, as the Extract input. The salt is the previous secret, passed through "derived".
    println!("handshake secret: {}", hex(&handshake));
    let hellos = sha256(&[hello_c.as_slice(), hello_s.as_slice()].concat());
    let s_hs = derive_secret(&handshake, "s hs traffic", &hellos); // @note The label says which secret, and the hash of both hellos ties it to this conversation.
    println!("s hs traffic: {}", hex(&s_hs));
    // @end

    // @step traffic
    let s_key = expand_label(&s_hs, "key", b"", 16); // @note An AES-128 key: 16 bytes.
    let s_iv = expand_label(&s_hs, "iv", b"", 12); // @note The static part of the nonce: 12 bytes.
    println!("s hs key: {}", hex(&s_key));
    println!("s hs iv: {}", hex(&s_iv));
    // @end

    // @step finished
    let finished_key = expand_label(&s_hs, "finished", b"", 32); // @note A separate key, so the Finished MAC never uses the traffic key itself.
    let verify_data = hmac256(&finished_key, &unhex(HASH_TO_CERT_VERIFY)); // @note The server proves it knows the handshake secret and saw the same conversation.
    println!("server finished: {}", hex(&verify_data));
    // @end

    // @step application
    let main_secret = hmac256(&derive_secret(&handshake, "derived", &empty), &[0; 32]); // @note The second Extract has nothing new to add, so its input is 32 zero bytes.
    println!("main secret: {}", hex(&main_secret));
    let c_ap = derive_secret(&main_secret, "c ap traffic", &unhex(HASH_TO_SERVER_FINISHED));
    let c_key = expand_label(&c_ap, "key", b"", 16);
    let c_iv = expand_label(&c_ap, "iv", b"", 12);
    println!("c ap traffic: {}", hex(&c_ap));
    println!("c ap key: {}", hex(&c_key));
    println!("c ap iv: {}", hex(&c_iv));
    // @end

    // @step record
    let open_record = |seq: u64, rec: &[u8]| -> Option<Vec<u8>> {
        let mut nonce = c_iv.clone();
        for (i, b) in seq.to_be_bytes().iter().enumerate() {
            nonce[4 + i] ^= b; // @note The record number, as 8 bytes padded on the left to 12, XORed into the IV.
        }
        let n = rec.len();
        let mut inner = decrypt_aead(Cipher::aes_128_gcm(), &c_key, Some(&nonce), &rec[..5], &rec[5..n - 16], &rec[n - 16..]).ok()?; // @note The 5-byte header is authenticated but not encrypted. One flipped bit anywhere fails the tag.
        while inner.last() == Some(&0) {
            inner.pop(); // @note Padding is zeros, and the content type is the last byte that is not zero.
        }
        Some(inner)
    };
    let record = unhex(RECORD);
    let inner = open_record(0, &record).unwrap();
    println!("record 0: type {}, content {}", inner[inner.len() - 1], hex(&inner[..inner.len() - 1]));
    let mut tampered = record.clone();
    tampered[20] ^= 1;
    println!("one bit flipped: {}", if open_record(0, &tampered).is_some() { "accepted" } else { "rejected" });
    println!("sequence 1: {}", if open_record(1, &record).is_some() { "accepted" } else { "rejected" });
    // @end
}
