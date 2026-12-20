// Hash a file in chunks with the standard library, then compare the result safely. Run: go run filehash.go
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"fmt"
	"os"
	"path/filepath"
)

func main() {
	// @step write
	dir, _ := os.MkdirTemp("", "dl-")
	path := filepath.Join(dir, "download.bin") // @note A stand-in for a file you downloaded.
	os.WriteFile(path, []byte("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), 0o600)      // @note 56 bytes, the NIST two-block example.
	// @end

	// @step stream
	h := sha256.New() // @note A hashing object that keeps the running value inside it.
	f, _ := os.Open(path)
	buf := make([]byte, 4) // @note Four bytes at a time so the loop shows. Real code reads 64 KiB or more.
	chunks := 0
	for {
		n, err := f.Read(buf)
		if n > 0 {
			h.Write(buf[:n]) // @note Feed one piece. The file is never held in memory all at once.
			chunks++
		}
		if err != nil {
			break
		}
	}
	f.Close()
	digest := fmt.Sprintf("%x", h.Sum(nil)) // @note The final padding is added here, once, and the 32 bytes come out as 64 hex digits.
	fmt.Println("sha256 :", digest)
	fmt.Println("chunks :", chunks)
	// @end

	// @step compare
	published := "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"           // @note What the download page says the hash should be.
	altered := "0" + published[1:] // @note The same text with its first digit changed, as if the file were damaged.
	same := func(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 } // @note Takes the same time wherever the texts differ.
	fmt.Println("match   :", same(digest, published))
	fmt.Println("altered :", same(digest, altered)) // @note A single changed digit is enough to fail.
	// @end
}
