// Decrypt one 'cenc' sample: AES-128 counter mode, with the counter running on across the sample's protected ranges.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/hex"
	"fmt"
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

var key = unhex("8a2f2a112c8b2bb32350df1dc6e93ae1") // the content key, from the license in a real player
var iv = unhex("9f3b7a1c52d0e468")                  // 8 bytes, from this sample's entry in senc
var subsamples = [][2]int{{5, 21}, {5, 19}}         // {clear bytes, protected bytes}, from the same entry
var sample = unhex("0000001665a7c00401097b20ae4a92f8906549b7007e71dab6190000001441ad89eedef6c6e8aea1a2a868b6f7da09fdca50")

// @step counter
func counterBlock(iv []byte) []byte {
	return append(append([]byte{}, iv...), make([]byte, 8)...) // @note The IV fills the first 8 bytes. The last 8 are the block counter, which starts at 0 for every sample.
}

// @end

// @step decrypt
func decrypt(sample []byte, subs [][2]int, restart bool) []byte {
	block, _ := aes.NewCipher(key)
	newStream := func() cipher.Stream { return cipher.NewCTR(block, counterBlock(iv)) } // @note CTR mode: encrypting and decrypting are the same XOR with the keystream.
	stream := newStream()
	out := append([]byte{}, sample...)
	o := 0
	for _, s := range subs {
		o += s[0] // @note Clear bytes are skipped: copied as they are, and they use up no keystream.
		if restart {
			stream = newStream() // @note The mistake: starting the counter over inside one sample.
		}
		stream.XORKeyStream(out[o:o+s[1]], sample[o:o+s[1]])
		o += s[1]
	}
	return out
}

// @end

// @step show
func main() {
	fmt.Println("counter block", hex.EncodeToString(counterBlock(iv)))
	before := 0
	for k, s := range subsamples {
		fmt.Printf("subsample %d: keystream starts at block %d, byte %d\n", k, before/16, before%16) // @note Bytes before it count straight through, so it starts mid-block when they are not a multiple of 16.
		before += s[1]
	}
	good, wrong := decrypt(sample, subsamples, false), decrypt(sample, subsamples, true)
	o := 0
	for k, s := range subsamples {
		fmt.Printf("nal %d: %s\n", k, good[o+s[0]:o+s[0]+s[1]])
		o += s[0] + s[1]
	}
	fmt.Println("restarted counter, nal 1:", hex.EncodeToString(wrong[o-subsamples[1][1]:]))
}

// @end
