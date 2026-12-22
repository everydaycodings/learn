// A tiny blockchain: blocks linked by hashes, a Merkle root of transactions, proof of work, and a checker. Go standard library only.
// Each block's hash is SHA-256 of "previous hash | Merkle root | nonce". A block counts only if its hash starts with K zero bits.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/bits"
	"strconv"
	"strings"
)

const K = 8 // difficulty: the hash must start with 8 zero bits, two hex zeros

var ZERO = strings.Repeat("0", 64)

var TXS = [][]string{
	{"alice pays bob 5", "bob pays carol 2"},
	{"carol pays dave 1"},
	{"dave pays alice 1", "alice pays erin 3"},
	{"erin pays bob 2"},
}

type Block struct {
	prev  string
	txs   []string
	nonce int
}

// @step hash
func sha(text string) string {
	sum := sha256.Sum256([]byte(text))
	return hex.EncodeToString(sum[:])
}

func zeroBits(h string) int {
	n := 0
	for _, c := range h {
		v, _ := strconv.ParseUint(string(c), 16, 8)
		if v == 0 {
			n += 4 // @note A hex zero is four zero bits.
		} else {
			return n + 4 - bits.Len8(uint8(v)) // @note Inside the first other digit, count the zeros in front of its first 1.
		}
	}
	return n
}

func merkleRoot(txs []string) string {
	if len(txs) == 0 {
		return sha("") // @note An empty block still has a root, so the checker never crashes on it.
	}
	level := []string{}
	for _, t := range txs {
		level = append(level, sha(t))
	}
	for len(level) > 1 {
		if len(level)%2 == 1 {
			level = append(level, level[len(level)-1]) // @note A lone last hash is paired with itself.
		}
		next := []string{}
		for i := 0; i < len(level); i += 2 {
			next = append(next, sha(level[i]+level[i+1]))
		}
		level = next
	}
	return level[0]
}

func blockHash(prev string, txs []string, nonce int) string {
	return sha(prev + "|" + merkleRoot(txs) + "|" + strconv.Itoa(nonce)) // @note Three things go in: the link, the transactions (as one root) and the nonce.
}

// @end

// @step mine
func mine(prev string, txs []string, k int) int {
	nonce := 0
	for zeroBits(blockHash(prev, txs, nonce)) < k {
		nonce++ // @note No shortcut exists: try the next number. On average 2 to the power k tries.
	}
	return nonce
}

// @end

// @step verify
func firstBad(blocks []Block, k int) string {
	for i, b := range blocks {
		before := ZERO
		if i > 0 {
			before = blockHash(blocks[i-1].prev, blocks[i-1].txs, blocks[i-1].nonce)
		}
		if b.prev != before {
			return fmt.Sprintf("block %d (link)", i+1) // @note This block points at a hash that is not the block before it.
		}
		if zeroBits(blockHash(b.prev, b.txs, b.nonce)) < k {
			return fmt.Sprintf("block %d (work)", i+1) // @note The block's own hash does not start with k zero bits. k comes from the checker, never from the block.
		}
	}
	return "none"
}

// @end

// @step run
func main() {
	var blocks []Block
	var tries []int
	prev := ZERO
	for i, txs := range TXS {
		nonce := mine(prev, txs, K)
		blocks = append(blocks, Block{prev, txs, nonce})
		prev = blockHash(prev, txs, nonce)
		tries = append(tries, nonce+1)
		fmt.Printf("block %d: nonce %d, hash %s, tries %d\n", i+1, nonce, prev[:12], nonce+1)
	}
	fmt.Println("first bad block, as mined          :", firstBad(blocks, K))

	edited := []string{"carol pays dave 100"}
	forged := append([]Block{blocks[0], {blocks[1].prev, edited, blocks[1].nonce}}, blocks[2:]...)
	fmt.Println("block 2 edited, nonce kept         :", firstBad(forged, K))

	first := blockHash(blocks[0].prev, blocks[0].txs, blocks[0].nonce)
	alone := append([]Block{blocks[0], {first, edited, mine(first, edited, K)}}, blocks[2:]...)
	fmt.Println("block 2 mined again, rest kept     :", firstBad(alone, K))

	relinked := []Block{blocks[0]} // fix every link but do no work
	prev = first
	keep := append([]Block{{"", edited, blocks[1].nonce}}, blocks[2:]...)
	for _, b := range keep {
		relinked = append(relinked, Block{prev, b.txs, b.nonce})
		prev = blockHash(prev, b.txs, b.nonce)
	}
	fmt.Println("links fixed, no work done          :", firstBad(relinked, K))
	fmt.Println("same chain, checker told K = 0     :", firstBad(relinked, 0), "(so never read K from the block)")

	redo := []Block{blocks[0]}
	spent := 0
	prev = first
	for _, txs := range append([][]string{edited}, TXS[2:]...) {
		nonce := mine(prev, txs, K)
		redo = append(redo, Block{prev, txs, nonce})
		prev = blockHash(prev, txs, nonce)
		spent += nonce + 1
	}
	honest := tries[1] + tries[2] + tries[3]
	fmt.Printf("blocks 2 to 4 mined again          : %s, %d tries (the honest blocks 2 to 4 took %d)\n", firstBad(redo, K), spent, honest)
	fmt.Println("empty list of blocks               :", firstBad(nil, K))
}

// @end
