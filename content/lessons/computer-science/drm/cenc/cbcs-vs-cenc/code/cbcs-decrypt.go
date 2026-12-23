// Decrypt one 'cbcs' sample: AES-128-CBC on a pattern of blocks, the chain restarting at the constant IV in every subsample.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/hex"
	"errors"
	"fmt"
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

var key = unhex("8a2f2a112c8b2bb32350df1dc6e93ae1") // the content key, from the license in a real player
var iv = unhex("6c0e4b9d27a5f1830be2d4c7a951368f")  // the constant IV, 16 bytes, from the tenc box
var subsamples = [][2]int{{5, 21}, {5, 19}}         // {clear bytes, protected bytes}, from senc
var pattern = [2]int{1, 9}                          // {crypt_byte_block, skip_byte_block}, from tenc
var sample = unhex("00000016656c3738cd7dce2cbef657d4bcfbf0051b6c6f776c7900000014416bf64328192a760e60925cde3061a71d313073")

// @step runs
func runs(size, crypt, skip int) [][2]int {
	blocks := size / 16 // @note Only whole 16-byte blocks count. A partial block at the end is never encrypted.
	out := [][2]int{}
	if skip == 0 {
		if blocks > 0 {
			out = append(out, [2]int{0, blocks * 16})
		}
		return out
	}
	for b := 0; b < blocks; b += crypt + skip {
		out = append(out, [2]int{b * 16, min(b+crypt, blocks) * 16}) // @note Encrypt crypt blocks, step over skip blocks, and repeat. 1 and 9 means block 0, block 10, block 20 and so on.
	}
	return out
}

// @end

// @step check
func check(size int, subs [][2]int, pat [2]int, iv []byte) error {
	if len(iv) != 16 {
		return fmt.Errorf("IV is %d bytes, CBC needs 16", len(iv))
	}
	if pat == [2]int{0, 0} && len(subs) > 0 {
		return errors.New("pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block") // @note Implementations disagree about 0:0 for video, so a reader that refuses it never guesses wrong.
	}
	total := 0
	for _, s := range subs {
		total += s[0] + s[1]
	}
	if total != size {
		return fmt.Errorf("subsamples cover %d bytes, sample is %d bytes", total, size)
	}
	return nil
}

// @end

// @step decrypt
func decrypt(sample []byte, subs [][2]int, pat [2]int, iv []byte, neverRestart bool) ([]byte, error) {
	if err := check(len(sample), subs, pat, iv); err != nil {
		return nil, err
	}
	block, _ := aes.NewCipher(key)
	out := append([]byte{}, sample...)
	o, prev := 0, iv
	for _, s := range subs {
		o += s[0] // @note The clear bytes are skipped: copied as they are.
		spans := [][2]int{}
		data := []byte{}
		for _, r := range runs(s[1], pat[0], pat[1]) {
			spans = append(spans, [2]int{o + r[0], o + r[1]})
			data = append(data, sample[o+r[0]:o+r[1]]...) // @note The encrypted blocks of this subsample, side by side. The clear blocks between them are left out of the chain.
		}
		if !neverRestart {
			prev = iv // @note The chain starts again at the IV for every subsample. This is the line the mistake leaves out.
		}
		plain := make([]byte, len(data))
		if len(data) > 0 {
			cipher.NewCBCDecrypter(block, prev).CryptBlocks(plain, data) // @note One CBC decryption over all the encrypted blocks of the subsample: each block is chained to the one before it.
		}
		u := 0
		for _, r := range spans {
			copy(out[r[0]:r[1]], plain[u:u+r[1]-r[0]])
			u += r[1] - r[0]
		}
		if len(data) > 0 {
			prev = data[len(data)-16:] // @note The last ciphertext block is what the next link would be chained to, if the chain went on.
		}
		o += s[1]
	}
	return out, nil
}

// @end

// @step show
func refused(sample []byte, subs [][2]int, pat [2]int, iv []byte) string {
	if _, err := decrypt(sample, subs, pat, iv, false); err != nil {
		return "refused: " + err.Error()
	}
	return "accepted"
}

func main() {
	clear, _ := decrypt(sample, subsamples, pattern, iv, false)
	fmt.Println("constant IV", hex.EncodeToString(iv))
	off := 0
	for k, s := range subsamples {
		r := runs(s[1], pattern[0], pattern[1])[0]
		fmt.Printf("subsample %d: encrypted %d-%d, clear after it %d-%d\n", k, off+s[0]+r[0], off+s[0]+r[1], off+s[0]+r[1], off+s[0]+s[1])
		off += s[0] + s[1]
	}
	fmt.Println("nal 0:", string(clear[5:26]))
	fmt.Println("nal 1:", string(clear[31:50]))
	fmt.Printf("readable without the key: \"%s\" and \"%s\"\n", sample[21:26], sample[47:50])
	wrong, _ := decrypt(sample, subsamples, pattern, iv, true)
	fmt.Println("chain not restarted, nal 1:", hex.EncodeToString(wrong[31:50]))
	fmt.Println("8-byte IV:", refused(sample, subsamples, pattern, iv[:8]))
	fmt.Println("pattern 0:0 for video:", refused(sample, subsamples, [2]int{0, 0}, iv))
	fmt.Println("subsamples add up to 49:", refused(sample, [][2]int{{5, 21}, {5, 18}}, pattern, iv))
	for _, size := range []int{21, 15} {
		done := 0
		for _, r := range runs(size, pattern[0], pattern[1]) {
			done += r[1] - r[0]
		}
		fmt.Printf("protected size %d: %d bytes decrypted, %d left clear\n", size, done, size-done)
	}
}

// @end
