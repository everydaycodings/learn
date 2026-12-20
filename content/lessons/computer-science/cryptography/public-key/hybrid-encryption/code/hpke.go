// HPKE base mode (RFC 9180) built by hand from X25519, HMAC-SHA-256 and AES-128-GCM: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM.
// First it reproduces the RFC's appendix A.1.1 test vector, then it locks a fresh file for a fresh recipient and tries seven attacks.
// Go 1.26 and later also have crypto/hpke; the last line asks it to open our package.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hmac"
	"crypto/hpke"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

var kemSuite = []byte("KEM\x00\x20")               // DHKEM(X25519, HKDF-SHA256)
var suite = []byte("HPKE\x00\x20\x00\x01\x00\x01") // KEM, KDF (HKDF-SHA256), AEAD (AES-128-GCM)
var x25519 = ecdh.X25519()

func cat(parts ...[]byte) []byte { return bytes.Join(parts, nil) }

func mac(key, data []byte) []byte {
	h := hmac.New(sha256.New, key)
	h.Write(data)
	return h.Sum(nil)
}

// @step kdf
func extract(salt, ikm []byte) []byte {
	if len(salt) == 0 {
		salt = make([]byte, 32) // @note HKDF-Extract. An empty salt means 32 zero bytes.
	}
	return mac(salt, ikm)
}

func expand(prk, info []byte, n int) []byte {
	return mac(prk, cat(info, []byte{1}))[:n] // @note HKDF-Expand for one block. Every length used here is 32 bytes or less, so one block is enough.
}

func labeledExtract(suite, salt []byte, label string, ikm []byte) []byte {
	return extract(salt, cat([]byte("HPKE-v1"), suite, []byte(label), ikm)) // @note The name, version and suite go in front, so a key made for one purpose can never be mistaken for another.
}

func labeledExpand(suite, prk []byte, label string, info []byte, n int) []byte {
	return expand(prk, cat([]byte{byte(n >> 8), byte(n)}, []byte("HPKE-v1"), suite, []byte(label), info), n)
}

// @end

// @step kem
func publicOf(sk []byte) []byte {
	k, _ := x25519.NewPrivateKey(sk)
	return k.PublicKey().Bytes()
}

func dh(sk, pk []byte) ([]byte, error) {
	k, err := x25519.NewPrivateKey(sk)
	if err != nil {
		return nil, err
	}
	p, err := x25519.NewPublicKey(pk)
	if err != nil {
		return nil, err
	}
	return k.ECDH(p) // @note Go returns an error when the result is all zeros, as RFC 9180 section 7.1.4 demands.
}

func encap(skE, pkR []byte) (enc, shared []byte) {
	enc = publicOf(skE) // @note enc is the throwaway public key. It travels with the message.
	d, _ := dh(skE, pkR)
	eae := labeledExtract(kemSuite, nil, "eae_prk", d)
	return enc, labeledExpand(kemSuite, eae, "shared_secret", cat(enc, pkR), 32) // @note The context is enc followed by the recipient's public key: both public keys are in the key.
}

func decap(enc, skR []byte) ([]byte, error) {
	d, err := dh(skR, enc)
	if err != nil {
		return nil, err
	}
	eae := labeledExtract(kemSuite, nil, "eae_prk", d)
	return labeledExpand(kemSuite, eae, "shared_secret", cat(enc, publicOf(skR)), 32), nil
}

// @end

// @step schedule
func keySchedule(shared, info []byte) (key, baseNonce []byte) {
	pskIDHash := labeledExtract(suite, nil, "psk_id_hash", nil) // @note Base mode has no pre-shared key, so this hashes the empty string.
	infoHash := labeledExtract(suite, nil, "info_hash", info)   // @note info is whatever the application wants bound to the key, such as a protocol name.
	context := cat([]byte{0}, pskIDHash, infoHash)              // @note The first byte is the mode: 0 is base mode.
	secret := labeledExtract(suite, shared, "secret", nil)
	return labeledExpand(suite, secret, "key", context, 16), labeledExpand(suite, secret, "base_nonce", context, 12)
}

// @end

// @step aead
func nonceFor(base []byte, seq int) []byte {
	n := bytes.Clone(base)
	for i := 0; i < 4; i++ {
		n[11-i] ^= byte(seq >> (8 * i)) // @note The base nonce XOR the message counter. Safe only because the key is new for every setup.
	}
	return n
}

func gcm(key []byte) cipher.AEAD {
	b, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(b)
	return g
}

func seal(key, base []byte, seq int, aad, pt []byte) []byte {
	return gcm(key).Seal(nil, nonceFor(base, seq), pt, aad)
}

func open(key, base []byte, seq int, aad, ct []byte) ([]byte, error) {
	return gcm(key).Open(nil, nonceFor(base, seq), ct, aad)
}

// @end

var header = []byte("keats.txt")
var app = []byte("hpke lesson v1") // info string: it says which application this key is for.

func mark(last bool) []byte {
	if last {
		return []byte{1}
	}
	return []byte{0}
}

// @step roundtrip
func lock(pkR, info []byte, chunks [][]byte) ([]byte, [][]byte) {
	skE := make([]byte, 32)
	rand.Read(skE) // @note A fresh throwaway key for every file. Reuse it and the next two files share a key and a nonce.
	enc, shared := encap(skE, pkR)
	key, base := keySchedule(shared, info)
	var cts [][]byte
	for i, c := range chunks {
		cts = append(cts, seal(key, base, i, cat(header, mark(i == len(chunks)-1)), c)) // @note The associated data carries the last-chunk mark, so a cut-off file fails.
	}
	return enc, cts
}

func unlock(skR, info, enc []byte, cts [][]byte) []byte {
	shared, err := decap(enc, skR)
	if err != nil || len(cts) == 0 { // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
		return nil
	}
	key, base := keySchedule(shared, info)
	var out []byte
	for i, c := range cts {
		pt, err := open(key, base, i, cat(header, mark(i == len(cts)-1)), c) // @note The counter is the chunk position: dropping or swapping a chunk breaks the nonce.
		if err != nil {
			return nil // @note One bad chunk and nothing is handed back.
		}
		out = append(out, pt...)
	}
	return out
}

// @end

func verdict(r []byte) string {
	if r == nil {
		return "rejected"
	}
	return "accepted"
}

func ok(b bool) string {
	if b {
		return "ok"
	}
	return "FAILED"
}

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

func main() {
	// @step vector
	skE := unhex("52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736")
	skR := unhex("4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8")
	info := unhex("4f6465206f6e2061204772656369616e2055726e")
	pt := unhex("4265617574792069732074727574682c20747275746820626561757479")
	enc0, shared0 := encap(skE, publicOf(skR))
	fmt.Println("rfc 9180 A.1.1 enc            :", ok(hex.EncodeToString(enc0) == "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431"))
	fmt.Println("rfc 9180 A.1.1 shared secret  :", ok(hex.EncodeToString(shared0) == "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc"))
	key0, base0 := keySchedule(shared0, info)
	fmt.Println("rfc 9180 A.1.1 key and nonce  :", ok(hex.EncodeToString(key0)+hex.EncodeToString(base0) == "4531685d41d65f03dc48f6b8302c05b056d890e5accaaf011cff4b7d"))
	cts0 := []string{"f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"}
	all := true
	for i, c := range cts0 {
		all = all && hex.EncodeToString(seal(key0, base0, i, []byte(fmt.Sprintf("Count-%d", i)), pt)) == c
	}
	fmt.Println("rfc 9180 A.1.1 ciphertexts    :", ok(all))
	again, _ := decap(enc0, skR)
	fmt.Println("rfc 9180 A.1.1 recipient side :", ok(bytes.Equal(again, shared0)))
	// @end

	skBob := make([]byte, 32)
	rand.Read(skBob)
	pkBob := publicOf(skBob)
	file := []byte("Beauty is truth, truth beauty")
	var chunks [][]byte
	for i := 0; i < len(file); i += 10 {
		chunks = append(chunks, file[i:min(i+10, len(file))])
	}
	enc, cts := lock(pkBob, app, chunks)
	fmt.Println("round trip, 3 chunks          :", string(unlock(skBob, app, enc, cts)))

	// @step attacks
	changed := append([][]byte{bytes.Clone(cts[0])}, cts[1:]...)
	changed[0][0] ^= 1
	fmt.Println("changed ciphertext            :", verdict(unlock(skBob, app, enc, changed)))
	fmt.Println("wrong info                    :", verdict(unlock(skBob, []byte("another app"), enc, cts))) // @note The same key pair and enc, but a different info string gives a different key.
	other := make([]byte, 32)
	rand.Read(other)
	fmt.Println("wrong recipient               :", verdict(unlock(other, app, enc, cts)))
	fmt.Println("last chunk dropped            :", verdict(unlock(skBob, app, enc, cts[:2])))
	fmt.Println("all chunks dropped            :", verdict(unlock(skBob, app, enc, nil)))
	fmt.Println("chunks reordered              :", verdict(unlock(skBob, app, enc, [][]byte{cts[1], cts[0], cts[2]})))
	fmt.Println("all-zero enc                  :", verdict(unlock(skBob, app, make([]byte, 32), cts))) // @note A hostile enc of 32 zero bytes makes the Diffie-Hellman result all zeros. RFC 9180 says to abort, and the library does.
	// @end

	// The standard library agrees: its single-shot Open takes enc followed by the ciphertext, made here with our own code from the RFC's keys.
	rk, _ := x25519.NewPrivateKey(skR)
	priv, _ := hpke.NewDHKEMPrivateKey(rk)
	wire := cat(enc0, seal(key0, base0, 0, nil, pt))
	got, err := hpke.Open(priv, hpke.HKDFSHA256(), hpke.AES128GCM(), info, wire)
	fmt.Println("go crypto/hpke opens ours     :", ok(err == nil && bytes.Equal(got, pt)))
	if err != nil || !bytes.Equal(got, pt) {
		panic("crypto/hpke disagrees with the hand-built version")
	}
}
