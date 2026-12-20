// Envelope encryption around AES-GCM: a stored record, a key ring, rewrapping and the retire check.
// The aes-gcm crate (RustCrypto) supplies AES-GCM. Everything around it is written here.
// Cargo.toml:  aes-gcm = "0.10.3"
// Every key and nonce below is a DEMO value written as readable text. A real key is random bytes.
use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::Aes128Gcm;
use std::collections::HashMap;

const NONCE: usize = 12;
const TAG: usize = 16;
const WRAPPED: usize = NONCE + 16 + TAG; // 44 bytes: nonce, locked data key, tag
const HEADER: usize = 1 + WRAPPED + NONCE; // 57 bytes before the locked file

struct Ring {
    primary: u8,
    keys: HashMap<u8, Vec<u8>>,
}

// @step aead
fn seal(key: &[u8], nonce: &[u8], aad: &[u8], data: &[u8]) -> Vec<u8> {
    let cipher = Aes128Gcm::new(key.into());
    cipher.encrypt(nonce.into(), Payload { msg: data, aad }).expect("seal") // @note The locked bytes with the 16-byte tag on the end.
}

fn unseal(key: &[u8], nonce: &[u8], aad: &[u8], locked: &[u8]) -> Option<Vec<u8>> {
    let cipher = Aes128Gcm::new(key.into());
    cipher.decrypt(nonce.into(), Payload { msg: locked, aad }).ok() // @note A wrong key, nonce or associated data, or one changed byte, all end here. Nothing is returned.
}
// @end

// @step wrap
fn wrap_aad(key_id: u8, context: &str) -> Vec<u8> {
    [&[key_id][..], context.as_bytes()].concat() // @note The key version and the context are bound to the wrapped key.
}

fn data_aad(context: &str) -> Vec<u8> {
    context.as_bytes().to_vec() // @note The file is bound to its context only. The version is left out, because rewrapping changes it and must not touch the file.
}

fn wrap_key(kek: &[u8], key_id: u8, context: &str, dek: &[u8], nonce: &[u8]) -> Vec<u8> {
    [nonce, &seal(kek, nonce, &wrap_aad(key_id, context), dek)].concat() // @note The nonce is stored in front: 12 + 16 + 16 = 44 bytes.
}

fn unwrap_key(kek: &[u8], key_id: u8, context: &str, wrapped: &[u8]) -> Option<Vec<u8>> {
    unseal(kek, &wrapped[..NONCE], &wrap_aad(key_id, context), &wrapped[NONCE..])
}
// @end

// @step ring
fn choose_key(ring: &Ring, write: bool, key_id: u8) -> i32 {
    if write {
        return if ring.keys.contains_key(&ring.primary) { ring.primary as i32 } else { -1 }; // @note New work always goes to the primary. A version that was only added is not the primary.
    }
    if ring.keys.contains_key(&key_id) { key_id as i32 } else { -1 } // @note Old records go to the version written inside them.
}

fn can_retire(ring: &Ring, key_id: u8, used: &[u8]) -> bool {
    ring.keys.contains_key(&key_id) && key_id != ring.primary && !used.contains(&key_id) // @note Three reasons to say no: not held, still primary, or a record still names it.
}
// @end

// @step record
fn seal_record(ring: &Ring, dek: &[u8], plaintext: &[u8], context: &str, wrap_nonce: &[u8], data_nonce: &[u8]) -> Vec<u8> {
    let id = choose_key(ring, true, 0) as u8;
    let wrapped = wrap_key(&ring.keys[&id], id, context, dek, wrap_nonce);
    [&[id][..], &wrapped, data_nonce, &seal(dek, data_nonce, &data_aad(context), plaintext)].concat() // @note Stored as key id, wrapped key, file nonce, locked file with its tag.
}

// Key id, wrapped key, file nonce, and the locked file with its tag.
fn parse_record(rec: &[u8]) -> Option<(u8, &[u8], &[u8], &[u8])> {
    if rec.len() < HEADER + TAG {
        return None;
    }
    Some((rec[0], &rec[1..1 + WRAPPED], &rec[1 + WRAPPED..HEADER], &rec[HEADER..])) // @note The pieces are slices of the record: nothing is copied.
}

fn open_record(ring: &Ring, rec: &[u8], context: &str) -> Result<Vec<u8>, String> {
    let (key_id, wrapped, data_nonce, locked) = parse_record(rec).ok_or("too short to be a record")?;
    if choose_key(ring, false, key_id) < 0 {
        return Err(format!("key version {key_id} is not in the ring"));
    }
    let dek = unwrap_key(&ring.keys[&key_id], key_id, context, wrapped).ok_or("the wrapped key was rejected")?;
    unseal(&dek, data_nonce, &data_aad(context), locked).ok_or_else(|| "the file was rejected".to_string())
}
// @end

// @step rewrap
fn rewrap(ring: &Ring, rec: &[u8], context: &str, wrap_nonce: &[u8]) -> Option<Vec<u8>> {
    open_record(ring, rec, context).ok()?; // @note Opening first proves the record is genuine and the context is right.
    let (key_id, wrapped, data_nonce, locked) = parse_record(rec)?;
    let dek = unwrap_key(&ring.keys[&key_id], key_id, context, wrapped)?;
    let new_id = choose_key(ring, true, 0) as u8;
    let new_wrapped = wrap_key(&ring.keys[&new_id], new_id, context, &dek, wrap_nonce); // @note Only the small wrapped key is made again, under the primary and with a new nonce.
    Some([&[new_id][..], &new_wrapped, data_nonce, locked].concat()) // @note The locked file is copied untouched: no file is read or rewritten.
}
// @end

// @step demo
fn nonce(kind: &str, n: u32) -> Vec<u8> {
    format!("{kind}nonce-{n:02}").into_bytes() // @note DEMO nonces, so every language prints the same bytes. Real nonces are random.
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    let (kek_v1, kek_v2) = (b"kek-v1-demo-only".to_vec(), b"kek-v2-demo-only".to_vec()); // @note DEMO ONLY. Readable text so you can see them. Real keys are random.
    let dek = [b"dek-ana-demo-001".as_slice(), b"dek-ben-demo-002", b"dek-cy-demo-0003"];
    let photo = ["sunrise on the beach", "birthday cake, candles lit", "mountain trail in fog"];
    let context = ["cust=ana;file=1", "cust=ben;file=2", "cust=cy;file=3"];

    let v1 = Ring { primary: 1, keys: HashMap::from([(1, kek_v1.clone())]) };
    let both = Ring { primary: 2, keys: HashMap::from([(1, kek_v1), (2, kek_v2)]) };
    let records: Vec<Vec<u8>> = (0..3).map(|i| seal_record(&v1, dek[i], photo[i].as_bytes(), context[i], &nonce("wrap", i as u32 + 1), &nonce("data", i as u32 + 1))).collect();

    let ana = &records[0];
    println!("ana record       : {}", hex(ana));
    println!("ana opens        : {}", String::from_utf8(open_record(&v1, ana, context[0]).unwrap()).unwrap());
    println!("in ben's slot    : rejected ({})", open_record(&v1, ana, context[1]).unwrap_err()); // @note The same bytes, read as Ben's file. The context is bound to the wrapped key, so it is refused.
    let ana2 = rewrap(&both, ana, context[0], &nonce("wrap", 11)).unwrap();
    println!("ana rewrapped    : {}", hex(&ana2));
    println!("locked file same : {}", if ana2[HEADER..] == ana[HEADER..] { "yes" } else { "no" });
    println!("v1 key on it     : rejected ({})", open_record(&v1, &ana2, context[0]).unwrap_err()); // @note The old main key alone cannot open a record that now names version 2.
    let used = [ana2[0], records[1][0], records[2][0]];
    println!("retire v1 now    : {}, {} records still use it", if can_retire(&both, 1, &used) { "yes" } else { "no" }, used.iter().filter(|&&u| u == 1).count()); // @note Two records still name version 1.
    let used = [ana2[0], rewrap(&both, &records[1], context[1], &nonce("wrap", 12)).unwrap()[0], rewrap(&both, &records[2], context[2], &nonce("wrap", 13)).unwrap()[0]];
    println!("retire v1 later  : {}", if can_retire(&both, 1, &used) { "yes, no record names it" } else { "no" });
}
// @end
