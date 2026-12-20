// A Merkle tree over eight small files: leaf hashes, pair hashes, the root, a proof for one file, and the check. Go standard library only.
// Tree shape and tag bytes follow RFC 9162 section 2.1 (the same as RFC 6962). Hashes are written as hex text.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

var files = [][2]string{{"a.txt", "alpha"}, {"b.txt", "bravo"}, {"c.txt", "charlie"}, {"d.txt", "delta"}, {"e.txt", "echo"}, {"f.txt", "foxtrot"}, {"g.txt", "golf"}, {"h.txt", "hotel"}}

// @step leaf
func leafHash(data []byte) string {
	sum := sha256.Sum256(append([]byte{0x00}, data...)) // @note The 00 tag goes in front, so a hashed file can never be mistaken for a hashed pair.
	return hex.EncodeToString(sum[:])
}

// @end

// @step node
func nodeHash(left, right string) string {
	l, _ := hex.DecodeString(left)
	r, _ := hex.DecodeString(right)
	sum := sha256.Sum256(append(append([]byte{0x01}, l...), r...)) // @note The 01 tag, then the two 32-byte hashes. Order matters: left first.
	return hex.EncodeToString(sum[:])
}

// @end

// @step root
func root(hashes []string) string {
	if len(hashes) == 1 {
		return hashes[0] // @note One hash left: that is the root of a tree with one leaf.
	}
	k := 1
	for k*2 < len(hashes) {
		k *= 2 // @note k is the largest power of two below the count. 8 leaves split 4 and 4, and 5 leaves split 4 and 1.
	}
	return nodeHash(root(hashes[:k]), root(hashes[k:])) // @note Each side becomes one hash, and the two are paired.
}

// @end

// @step proof
type step struct{ side, hash string }

func proof(index int, hashes []string) []step {
	if len(hashes) == 1 {
		return nil // @note A single leaf needs no help: it is the root.
	}
	k := 1
	for k*2 < len(hashes) {
		k *= 2
	}
	if index < k {
		return append(proof(index, hashes[:k]), step{"right", root(hashes[k:])}) // @note The leaf is in the left half, so the whole right half is folded into one hash and handed over.
	}
	return append(proof(index-k, hashes[k:]), step{"left", root(hashes[:k])}) // @note The leaf is in the right half, so the left half is handed over, and it sits on the left.
}

// @end

// @step verify
func verify(data []byte, steps []step, expected string) bool {
	h := leafHash(data) // @note Start from the file itself, never from a hash the sender supplies.
	for _, s := range steps {
		if s.side == "left" {
			h = nodeHash(s.hash, h) // @note Climb one level per step. The side says whether the sibling goes on the left or the right.
		} else {
			h = nodeHash(h, s.hash)
		}
	}
	return h == expected // @note The root must come from a place you trust, not from the sender of the proof.
}

// @end

func accepted(b bool) string {
	if b {
		return "accepted"
	}
	return "rejected"
}

func main() {
	hashes := make([]string, len(files))
	for i, f := range files {
		hashes[i] = leafHash([]byte(f[1]))
	}
	top := root(hashes)
	fmt.Println("leaf c.txt       :", hashes[2])
	fmt.Println("pair a.txt+b.txt :", nodeHash(hashes[0], hashes[1]))
	fmt.Println("root of 8 files  :", top)
	steps := proof(2, hashes)
	fmt.Printf("proof for c.txt, index 2: %d hashes, %d bytes\n", len(steps), len(steps)*32)
	for _, s := range steps {
		fmt.Printf("  %-5s %s\n", s.side, s.hash)
	}
	fmt.Println("verify charlie   :", accepted(verify([]byte("charlie"), steps, top)))
	fmt.Println("verify charlie!  :", accepted(verify([]byte("charlie!"), steps, top)))
	swapped := make([]step, len(steps))
	for i, s := range steps {
		swapped[i] = step{map[string]string{"left": "right", "right": "left"}[s.side], s.hash}
	}
	fmt.Println("verify, sides swapped :", accepted(verify([]byte("charlie"), swapped, top)))
	fmt.Println("root of 5 files  :", root(hashes[:5]))
}
