// Cargo.toml:  openssl = "=0.10.83"   (the OpenSSL library, called from Rust)
use openssl::encrypt::{Decrypter, Encrypter};
use openssl::error::ErrorStack;
use openssl::hash::MessageDigest;
use openssl::pkey::{PKey, Private, Public};
use openssl::rsa::{Padding, Rsa};

// @step encrypt
fn lock(key: &PKey<Public>, message: &[u8]) -> Result<Vec<u8>, ErrorStack> {
    let mut e = Encrypter::new(key)?; // @note Needs only the public key.
    e.set_rsa_padding(Padding::PKCS1_OAEP)?; // @note OAEP adds fresh random bytes first, so every run gives a different result.
    e.set_rsa_oaep_md(MessageDigest::sha256())?; // @note Name the hash yourself: OpenSSL's default here is SHA-1.
    e.set_rsa_mgf1_md(MessageDigest::sha256())?; // @note The mask function uses a hash too. Both sides must choose the same one.
    let mut out = vec![0; e.encrypt_len(message)?];
    let n = e.encrypt(message, &mut out)?;
    out.truncate(n);
    Ok(out)
}
// @end

// @step decrypt
fn unlock(key: &PKey<Private>, ciphertext: &[u8]) -> Result<Vec<u8>, ErrorStack> {
    let mut d = Decrypter::new(key)?; // @note Needs the private key. Unlocking undoes the power, then OAEP checks its own structure.
    d.set_rsa_padding(Padding::PKCS1_OAEP)?;
    d.set_rsa_oaep_md(MessageDigest::sha256())?;
    d.set_rsa_mgf1_md(MessageDigest::sha256())?;
    let mut out = vec![0; d.decrypt_len(ciphertext)?];
    let n = d.decrypt(ciphertext, &mut out)?;
    out.truncate(n);
    Ok(out)
}
// @end

fn main() {
    // @step keys
    let private_key = PKey::from_rsa(Rsa::generate(3072).unwrap()).unwrap(); // @note 3072-bit modulus. The public exponent is 65537, the value nearly everyone uses.
    let public_key = PKey::public_key_from_der(&private_key.public_key_to_der().unwrap()).unwrap(); // @note The half you can hand to anyone.
    // @end

    let message = b"attack at dawn"; // @note RSA locks only a short message: at most 3072/8 - 2*32 - 2 = 318 bytes here. Real systems lock a random key, not a document.

    let ciphertext = lock(&public_key, message).unwrap();
    println!("ciphertext bytes: {}", ciphertext.len()); // @note Always as long as the modulus: 384 bytes for 3072 bits.

    let plain = unlock(&private_key, &ciphertext).unwrap();
    println!("decrypted: {}", String::from_utf8(plain).unwrap());

    // @step fresh
    let again = lock(&public_key, message).unwrap(); // @note The same message under the same key...
    println!("same ciphertext twice: {}", if again == ciphertext { "True" } else { "False" }); // @note ...gives a different ciphertext. Textbook RSA would give an identical one.
    // @end

    // @step tamper
    let mut forged = ciphertext.clone();
    forged[10] ^= 1; // @note Flip one bit of the ciphertext.
    if unlock(&private_key, &forged).is_err() { // @note The library returns one error for every kind of failure, so the caller cannot tell which check failed.
        println!("tampered: rejected"); // @note Never tell the sender why. Different messages for different failures are what padding oracle attacks feed on.
    }
    // @end
}
