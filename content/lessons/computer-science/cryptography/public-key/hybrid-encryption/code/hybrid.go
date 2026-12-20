// Hybrid encryption with a toy capsule: Alice locks a file for Bob, who has published one public number.
// The capsule uses the clock of 23 (as in the Diffie-Hellman lesson). The key derivation (HKDF-SHA-256) and the lock (AES-128-GCM) are real.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
)

const P, G = 23, 5
const BobSK, BobPK = 15, 19 // Bob keeps 15 and publishes 5^15 mod 23 = 19

var label = []byte("toy-hybrid v1")
var header = []byte("keats.txt")

func pow(b, e int) int {
	r := 1
	for i := 0; i < e; i++ {
		r = r * b % P
	}
	return r
}

// @step capsule
func encap(pkR, e int) (enc, shared int) {
	return pow(G, e), pow(pkR, e) // @note Alice's throwaway number e gives the public enc (5^e) and, with Bob's public number, the shared number. Both come from one e.
}

func decap(enc, sk int) (int, bool) {
	if enc < 2 || enc > P-2 { // @note Refuse 0, 1 and 22 (and anything off the clock): they force the shared number to one of two values.
		return 0, false
	}
	return pow(enc, sk), true // @note Bob raises enc to his private number and gets Alice's number without ever seeing e.
}

// @end

// @step derive
func deriveKey(shared, enc, pkR int) []byte {
	info := append(append([]byte{}, label...), byte(enc), byte(pkR))            // @note The label says what the key is for. enc and Bob's public number tie the key to this capsule and this recipient.
	key, _ := hkdf.Key(sha256.New, []byte{byte(shared)}, nil, string(info), 16) // @note 16 bytes for AES-128. Never use the shared number itself as a key.
	return key
}

// @end

// @step nonce
func counterNonce(index int, last bool) []byte {
	n := make([]byte, 12)
	binary.BigEndian.PutUint32(n[7:], uint32(index)) // @note Seven zero bytes, then the chunk number in four bytes...
	if last {
		n[11] = 1 // @note ...then 1 for the last chunk. A counter is safe here only because the key is new for every package.
	}
	return n
}

// @end

func gcm(key []byte) cipher.AEAD {
	b, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(b)
	return g
}

// @step seal
func sealFile(pkR, e int, chunks [][]byte) (int, [][]byte, []byte) {
	enc, shared := encap(pkR, e)
	key := deriveKey(shared, enc, pkR)
	var sealed [][]byte
	for i, c := range chunks {
		sealed = append(sealed, gcm(key).Seal(nil, counterNonce(i, i == len(chunks)-1), c, header)) // @note The file name is the associated data: checked, not hidden. The last chunk is sealed as the last.
	}
	return enc, sealed, key
}

// @end

// @step open
func openFile(sk, pk, enc int, sealed [][]byte) []byte {
	shared, ok := decap(enc, sk)
	if !ok || len(sealed) == 0 { // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
		return nil
	}
	key := deriveKey(shared, enc, pk)
	var out []byte
	for i, blob := range sealed {
		pt, err := gcm(key).Open(nil, counterNonce(i, i == len(sealed)-1), blob, header) // @note Bob treats the chunk he received last as the last one, so a cut-off file fails here.
		if err != nil {
			return nil // @note One bad chunk and nothing is handed back.
		}
		out = append(out, pt...)
	}
	return out // @note Plaintext is released only after every chunk has been checked.
}

// @end

func verdict(r []byte, no string) string {
	if r == nil {
		return no
	}
	return "accepted"
}

func main() {
	file := []byte("Beauty is truth, truth beauty")
	var chunks [][]byte
	for i := 0; i < len(file); i += 10 {
		chunks = append(chunks, file[i:min(i+10, len(file))])
	}
	enc, sealed, key := sealFile(BobPK, 6, chunks)
	_, alice := encap(BobPK, 6)
	bob, _ := decap(enc, BobSK)
	fmt.Printf("enc=%d alice=%d bob=%d\n", enc, alice, bob)
	fmt.Printf("key %x\n", key)
	for i, c := range sealed {
		fmt.Printf("chunk %d %x\n", i+1, c)
	}

	// @step attacks
	fmt.Println("opened:", string(openFile(BobSK, BobPK, enc, sealed)))
	edited := append([][]byte{bytes.Clone(sealed[0])}, sealed[1:]...)
	edited[0][0] ^= 1 // @note One flipped bit in chunk 1.
	fmt.Println("edited chunk:", verdict(openFile(BobSK, BobPK, enc, edited), "rejected"))
	fmt.Println("last chunk dropped:", verdict(openFile(BobSK, BobPK, enc, sealed[:2]), "rejected"))                            // @note Chunks 1 and 2 are untouched, but chunk 2 was not sealed as the last, so its check fails.
	fmt.Println("all chunks dropped:", verdict(openFile(BobSK, BobPK, enc, nil), "rejected"))
	fmt.Println("chunks swapped:", verdict(openFile(BobSK, BobPK, enc, [][]byte{sealed[1], sealed[0], sealed[2]}), "rejected")) // @note The chunk number is in every nonce, so order matters.
	fmt.Println("enc 31 (not 8):", verdict(openFile(BobSK, BobPK, 31, sealed), "refused"))                                      // @note 31 is 8 on the clock, but it is not a value Bob accepts.
	fmt.Println("wrong recipient:", verdict(openFile(7, pow(G, 7), enc, sealed), "rejected"))                                   // @note Carol (private 7, public 17) cannot open a package made for Bob.
	// @end
}
