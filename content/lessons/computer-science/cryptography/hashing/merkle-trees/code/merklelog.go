// An append-only log kept as a Merkle tree: inclusion proofs, consistency proofs, and what the checks refuse. Go standard library only.
// The tree and both checks follow RFC 9162 section 2.1 (the same tree as RFC 6962). Hashes are written as hex text.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

var texts = []string{"alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo"} // a.txt to k.txt

// @step tree
func sha(prefix byte, parts ...[]byte) string {
	buf := []byte{prefix}
	for _, p := range parts {
		buf = append(buf, p...)
	}
	sum := sha256.Sum256(buf)
	return hex.EncodeToString(sum[:])
}

func unhex(h string) []byte { b, _ := hex.DecodeString(h); return b }

func leafHash(data []byte) string { return sha(0x00, data) } // @note The 00 tag marks a file.

func nodeHash(l, r string) string { return sha(0x01, unhex(l), unhex(r)) } // @note The 01 tag marks a pair.

func split(n int) int {
	k := 1
	for k*2 < n {
		k *= 2
	}
	return k // @note The largest power of two below n.
}

func root(hs []string) string {
	if len(hs) == 1 {
		return hs[0]
	}
	k := split(len(hs))
	return nodeHash(root(hs[:k]), root(hs[k:]))
}

// @end

// @step inclusion
func inclusionPath(m int, hs []string) []string {
	if len(hs) == 1 {
		return nil
	}
	k := split(len(hs))
	if m < k {
		return append(inclusionPath(m, hs[:k]), root(hs[k:])) // @note Only hashes travel. Which side each one is on is worked out from the index and the size.
	}
	return append(inclusionPath(m-k, hs[k:]), root(hs[:k]))
}

func verifyInclusion(index, size int, leaf string, path []string, trusted string) bool {
	if index < 0 || index >= size {
		return false // @note A position outside the log is refused before any hashing.
	}
	fn, sn, r := index, size-1, leaf // @note fn follows the leaf's position, sn follows the last leaf's. They show the side at each level.
	for _, p := range path {
		if sn == 0 {
			return false // @note The proof has more hashes than the tree is tall.
		}
		if fn&1 == 1 || fn == sn {
			r = nodeHash(p, r) // @note The sibling is on the left. (When fn equals sn, the sibling is a hash of a smaller left part.)
			for fn&1 == 0 && fn != 0 {
				fn >>= 1 // @note Skip the levels where this branch had no sibling at all.
				sn >>= 1
			}
		} else {
			r = nodeHash(r, p)
		}
		fn >>= 1
		sn >>= 1
	}
	return sn == 0 && r == trusted // @note The proof must use up exactly the right number of hashes, and reach the trusted root.
}

// @end

// @step consistency
func consistencyProof(m int, hs []string, known bool) []string {
	if m == len(hs) {
		if known {
			return nil
		}
		return []string{root(hs)}
	}
	k := split(len(hs))
	if m <= k {
		return append(consistencyProof(m, hs[:k], known), root(hs[k:])) // @note The old tree is either the left part of the new one, or its left part plus something inside the right part.
	}
	return append(consistencyProof(m-k, hs[k:], false), root(hs[:k]))
}

func verifyConsistency(first, second int, firstRoot, secondRoot string, proof []string) bool {
	if !(first > 0 && first < second) || len(proof) == 0 {
		return false
	}
	path := proof
	if first&(first-1) == 0 {
		path = append([]string{firstRoot}, proof...) // @note When the old size is a power of two, the old root is itself one of the nodes.
	}
	fn, sn := first-1, second-1
	for fn&1 == 1 {
		fn >>= 1
		sn >>= 1
	}
	fr, sr := path[0], path[0] // @note Rebuild BOTH roots from the same hashes: the old one and the new one.
	for _, c := range path[1:] {
		if sn == 0 {
			return false
		}
		if fn&1 == 1 || fn == sn {
			fr, sr = nodeHash(c, fr), nodeHash(c, sr)
			for fn&1 == 0 && fn != 0 {
				fn >>= 1
				sn >>= 1
			}
		} else {
			sr = nodeHash(sr, c)
		}
		fn >>= 1
		sn >>= 1
	}
	return fr == firstRoot && sr == secondRoot && sn == 0 // @note Both rebuilt roots must match the heads we hold, and the proof must be used up.
}

// @end

func word(ok bool) string {
	if ok {
		return "accepted"
	}
	return "refused"
}

func main() {
	leaves := make([]string, len(texts))
	for i, t := range texts {
		leaves[i] = leafHash([]byte(t))
	}
	head5 := root(leaves[:5]) // @note A head is what we saved when the log had that many entries.
	head8 := root(leaves[:8])
	head11 := root(leaves)
	fmt.Println("head at 5 entries  :", head5)
	fmt.Println("head at 8 entries  :", head8)
	fmt.Println("head at 11 entries :", head11)
	p2 := inclusionPath(2, leaves)
	p10 := inclusionPath(10, leaves)
	fmt.Printf("c.txt in 11 : proof length %d, %s\n", len(p2), word(verifyInclusion(2, 11, leaves[2], p2, head11)))
	fmt.Printf("k.txt in 11 : proof length %d, %s\n", len(p10), word(verifyInclusion(10, 11, leaves[10], p10, head11)))
	c58 := consistencyProof(5, leaves[:8], true)
	c811 := consistencyProof(8, leaves, true)
	fmt.Printf("5 -> 8      : proof length %d, %s\n", len(c58), word(verifyConsistency(5, 8, head5, head8, c58)))
	fmt.Printf("8 -> 11     : proof length %d, %s\n", len(c811), word(verifyConsistency(8, 11, head8, head11, c811)))

	// @step attacks
	fmt.Println("attacks")
	forged := leafHash([]byte("charlie!"))
	fmt.Println("  edited file charlie!         :", word(verifyInclusion(2, 11, forged, p2, head11)))
	fmt.Println("  real file at index 3         :", word(verifyInclusion(3, 11, leaves[2], p2, head11)))
	fmt.Println("  index 11 in a log of 11      :", word(verifyInclusion(11, 11, leaves[10], p10, head11)))
	fmt.Println("  one hash cut from the proof  :", word(verifyInclusion(2, 11, leaves[2], p2[1:], head11)))
	fmt.Println("  one hash added to the proof  :", word(verifyInclusion(2, 11, leaves[2], append(append([]string{}, p2...), leaves[0]), head11)))
	inner := append(unhex(root(leaves[0:2])), unhex(root(leaves[2:4]))...) // @note 64 bytes: the two children of the node above leaves 0 to 3.
	fmt.Println("  two child hashes as a file   :", word(verifyInclusion(0, 11, leafHash(inner), []string{root(leaves[4:8]), root(leaves[8:])}, head11)))
	evil := append([]string{}, leaves...)
	evil[2] = leafHash([]byte("evil"))
	fmt.Println("  evil.txt with its own root   :", word(verifyInclusion(2, 11, evil[2], inclusionPath(2, evil), head11))) // @note We check against OUR saved head. The root that arrives with the proof is never used.
	rewritten := append([]string{}, leaves...)
	rewritten[0] = leafHash([]byte("alpha!"))
	fmt.Println("  history rewritten (a.txt)    :", word(verifyConsistency(8, 11, head8, root(rewritten), consistencyProof(8, rewritten, true))))
	same := root(leaves[:3]) == root(append(append([]string{}, leaves[:3]...), leaves[2]))
	if same {
		fmt.Println("  [a,b,c] and [a,b,c,c]        : same root")
	} else {
		fmt.Println("  [a,b,c] and [a,b,c,c]        : different roots")
	}
	// @end
}
