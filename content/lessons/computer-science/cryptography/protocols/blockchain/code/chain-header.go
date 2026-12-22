// Recompute the hash of the first Bitcoin block (block 0, the "genesis block") from its 80-byte header. Go standard library only.
// Layout: https://developer.bitcoin.org/reference/block_chain.html#block-headers (hashes in internal byte order, other numbers little-endian).
// Values: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
package main

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
)

const (
	version   = 1
	timeStamp = 1231006505 // seconds since 1 January 1970, UTC
	bitsField = 0x1D00FFFF // the target, in Bitcoin's short notation
	nonce     = 2083236893
	prevHash  = "0000000000000000000000000000000000000000000000000000000000000000"
	merkle    = "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b"
	published = "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f"
)

// @step header
func le32(n uint32) []byte {
	b := make([]byte, 4)
	binary.LittleEndian.PutUint32(b, n) // @note Four bytes, the least significant first.
	return b
}

func reversed(b []byte) []byte {
	out := make([]byte, len(b))
	for i := range b {
		out[len(b)-1-i] = b[i]
	}
	return out
}

func headerBytes(v uint32, prev, root string, t, bits, n uint32, reverseRoot bool) []byte {
	p, _ := hex.DecodeString(prev)
	r, _ := hex.DecodeString(root)
	if reverseRoot {
		r = reversed(r)
	}
	out := append(le32(v), reversed(p)...) // @note The two hashes are stored with their bytes in reverse order compared with how people write them.
	out = append(out, r...)
	out = append(out, le32(t)...)
	out = append(out, le32(bits)...)
	return append(out, le32(n)...)
}

// @end

// @step hash
func doubleSha(b []byte) []byte {
	once := sha256.Sum256(b)
	twice := sha256.Sum256(once[:]) // @note SHA-256 applied to the SHA-256 of the header.
	return twice[:]
}

func blockID(header []byte) string {
	return hex.EncodeToString(reversed(doubleSha(header))) // @note The digest is shown with its bytes reversed. That is why a valid hash starts with zeros when written out.
}

// @end

// @step target
func targetHex(bits uint32) string {
	exponent, mantissa := bits>>24, bits&0xffffff
	s := fmt.Sprintf("%06x", mantissa) + strings.Repeat("00", int(exponent)-3) // @note The mantissa, then exponent - 3 zero bytes: 0x1d00ffff means ffff followed by 26 zero bytes.
	return strings.Repeat("0", 64-len(s)) + s
}

func zeroBits(h string) int {
	v, _ := new(big.Int).SetString(h, 16)
	return 256 - v.BitLen()
}

// @end

// @step run
func yes(b bool) string {
	if b {
		return "yes"
	}
	return "no"
}

func main() {
	header := headerBytes(version, prevHash, merkle, timeStamp, bitsField, nonce, true)
	ours := blockID(header)
	target := targetHex(bitsField)
	fmt.Println("header bytes        :", len(header))
	fmt.Println("header (hex)        :", hex.EncodeToString(header))
	fmt.Println("SHA-256 twice, raw  :", hex.EncodeToString(doubleSha(header)))
	fmt.Println("reversed (as shown) :", ours)
	fmt.Println("published hash      :", published)
	fmt.Println("matches published   :", yes(ours == published))
	fmt.Println("target from bits    :", target)
	fmt.Println("hash at most target :", yes(ours <= target))
	fmt.Println("leading zero bits   :", zeroBits(ours))
	other := blockID(headerBytes(version, prevHash, merkle, timeStamp, bitsField, nonce+1, true))
	fmt.Println("nonce plus one      :", other[:12], "matches:", yes(other == published), "meets target:", yes(other <= target))
	wrong := blockID(headerBytes(version, prevHash, merkle, timeStamp, bitsField, nonce, false))
	fmt.Println("root not reversed   :", wrong[:12], "matches:", yes(wrong == published))
}

// @end
