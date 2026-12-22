// A receiver that checks the tag before it decrypts or looks at padding, and has one error (RustCrypto).
// Cargo.toml:  aes = "0.8.4"  cbc = { version = "0.1.2", features = ["alloc"] }  hmac = "0.12.1"  sha2 = "0.10.8"
use aes::cipher::block_padding::{NoPadding, Pkcs7};
use aes::cipher::{BlockDecryptMut, BlockEncryptMut, KeyIvInit};
use hmac::{Hmac, Mac};
use sha2::Sha256;

// @step keys
const ENC_KEY: [u8; 16] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; // @note The encryption key. In real code it comes from a key store, and it is random.
const MAC_KEY: &[u8] = b"mac-key-4f9a2c"; // @note A second, separate key for the tag.
const IV: [u8; 16] = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]; // @note Fixed here so the output can be checked. In real code the IV is fresh and random for every message.
// @end

fn mac(iv: &[u8], ct: &[u8]) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(MAC_KEY).unwrap();
    m.update(iv);
    m.update(ct);
    m
}

// @step tag
fn tag_for(iv: &[u8], ct: &[u8]) -> Vec<u8> {
    mac(iv, ct).finalize().into_bytes().to_vec() // @note The tag covers the IV and the ciphertext, which are exactly the bytes the receiver is about to act on.
}
// @end

// @step seal
fn seal_raw(ready: &[u8]) -> Vec<u8> {
    let ct = cbc::Encryptor::<aes::Aes128>::new(&ENC_KEY.into(), &IV.into()).encrypt_padded_vec_mut::<NoPadding>(ready); // @note Encrypt first. The input is already a whole number of blocks.
    [IV.to_vec(), ct.clone(), tag_for(&IV, &ct)].concat() // @note Then tag what is sent. The wire is the IV, the ciphertext, then the 32-byte tag.
}

fn seal(message: &[u8]) -> Vec<u8> {
    let n = 16 - message.len() % 16; // @note PKCS#7: add N bytes that each have the value N, so the length is a whole number of 16-byte blocks.
    seal_raw(&[message, &vec![n as u8; n]].concat())
}
// @end

// @step open
fn open(wire: &[u8]) -> Result<Vec<u8>, &'static str> {
    if wire.len() < 64 || (wire.len() - 48) % 16 != 0 { // @note The shortest valid wire is IV 16 + one block 16 + tag 32. Anything else is refused before any cipher runs.
        return Err("invalid message");
    }
    let (iv, rest) = wire.split_at(16);
    let (ct, tag) = rest.split_at(rest.len() - 32);
    mac(iv, ct).verify_slice(tag).map_err(|_| "invalid message")?; // @note The tag is checked first, with a comparison that takes the same time wherever the two differ.
    cbc::Decryptor::<aes::Aes128>::new(&ENC_KEY.into(), iv.into()) // @note Only a message that passed the tag reaches the cipher and the padding check.
        .decrypt_padded_vec_mut::<Pkcs7>(ct)
        .map_err(|_| "invalid message") // @note Even bad padding gives the same words. The reason belongs in a private server log, never in the reply.
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn main() {
    let wire = seal(b"PAY 100 TO BOB");
    println!("ciphertext : {}", hex(&wire[16..wire.len() - 32]));
    println!("tag        : {}", hex(&wire[wire.len() - 32..]));
    println!("opened     : {}", String::from_utf8(open(&wire).unwrap()).unwrap());

    // @step cases
    let flip = |i: usize| { let mut c = wire.clone(); c[i] ^= 1; c };
    let mut ragged = wire[..wire.len() - 32].to_vec();
    ragged.push(b'x');
    ragged.extend_from_slice(&wire[wire.len() - 32..]);
    let cases: Vec<(&str, Vec<u8>)> = vec![
        ("bit flipped in the ciphertext", flip(16)), // @note Damage the ciphertext.
        ("bit flipped in the iv        ", flip(15)), // @note Damage the IV. This is the byte that would turn the padding invalid if the tag did not cover it.
        ("tag cut short                ", wire[..wire.len() - 1].to_vec()),
        ("empty input                  ", vec![]),
        ("not whole blocks             ", ragged),
        ("zero blocks, valid tag       ", [IV.to_vec(), tag_for(&IV, &[])].concat()), // @note Nothing to decrypt. The length rule refuses it, and a valid tag does not change that.
        ("bad padding, valid tag       ", seal_raw(b"PAY 100 TO BOB\x00\x00")), // @note A sender who tags a message with broken padding. It still gets the one error.
    ];
    for (label, w) in cases {
        match open(&w) {
            Ok(_) => println!("{} : opened", label),
            Err(e) => println!("{} : {}", label, e),
        }
    }
    // @end
}
