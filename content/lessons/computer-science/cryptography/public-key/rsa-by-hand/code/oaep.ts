// RSA-OAEP with Node's built-in crypto module. No packages.
import { constants, generateKeyPairSync, privateDecrypt, publicEncrypt } from "node:crypto"

// @step keys
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 3072, publicExponent: 65537 }) // @note 3072-bit modulus and the public exponent 65537 that nearly everyone uses.
const oaep = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" } // @note OAEP padding with SHA-256. Node uses the same hash for its mask function. Name it explicitly: the default is SHA-1.
// @end

const message = Buffer.from("attack at dawn") // @note RSA locks only a short message: at most 3072/8 - 2*32 - 2 = 318 bytes here. Real systems lock a random key, not a document.

// @step encrypt
const ciphertext = publicEncrypt({ key: publicKey, ...oaep }, message) // @note Needs only the public key. OAEP adds fresh random bytes first, so every run gives a different result.
console.log("ciphertext bytes:", ciphertext.length) // @note Always as long as the modulus: 384 bytes for 3072 bits.
// @end

// @step decrypt
console.log("decrypted:", privateDecrypt({ key: privateKey, ...oaep }, ciphertext).toString()) // @note Needs the private key. Unlocking undoes the power, then OAEP checks its own structure.
// @end

// @step fresh
const again = publicEncrypt({ key: publicKey, ...oaep }, message) // @note The same message under the same key...
console.log("same ciphertext twice:", ciphertext.equals(again) ? "True" : "False") // @note ...gives a different ciphertext. Textbook RSA would give an identical one.
// @end

// @step tamper
const forged = Buffer.from(ciphertext)
forged[10] ^= 1 // @note Flip one bit of the ciphertext.
try {
  privateDecrypt({ key: privateKey, ...oaep }, forged)
} catch { // @note The library raises one error for every kind of failure, so the caller cannot tell which check failed.
  console.log("tampered: rejected") // @note Never tell the sender why. Different messages for different failures are what padding oracle attacks feed on.
}
// @end
