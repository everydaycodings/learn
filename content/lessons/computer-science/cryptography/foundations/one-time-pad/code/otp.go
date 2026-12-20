// The one-time pad: XOR with a key as long as the message, and a pad book that never gives out a byte twice.
package main

import (
	"bytes"
	"encoding/hex"
	"errors"
	"fmt"
)

// @step xor
func xor(a, b []byte) []byte {
	if len(a) != len(b) {
		panic("lengths differ")
	}
	out := make([]byte, len(a))
	for i := range a {
		out[i] = a[i] ^ b[i] // @note Each result byte is one message byte XOR one key byte.
	}
	return out
}

func encrypt(message, pad []byte) ([]byte, error) {
	if len(pad) < len(message) {
		return nil, errors.New("pad is shorter than the message") // @note A short key would have to repeat. That breaks the guarantee, so refuse.
	}
	return xor(message, pad[:len(message)]), nil
}

// @end

// @step book
type PadBook struct {
	pad  []byte
	used []bool // @note One flag per pad byte. A byte is used at most once.
}

func NewPadBook(pad []byte) *PadBook {
	return &PadBook{pad: append([]byte(nil), pad...), used: make([]bool, len(pad))}
}

func (b *PadBook) take(offset, n int) ([]byte, error) {
	if offset < 0 || offset+n > len(b.pad) {
		return nil, errors.New("those pad bytes are missing")
	}
	for i := offset; i < offset+n; i++ {
		if b.used[i] {
			return nil, errors.New("those pad bytes are used") // @note Checked before anything changes, so a refusal burns nothing.
		}
	}
	key := append([]byte(nil), b.pad[offset:offset+n]...)
	for i := offset; i < offset+n; i++ {
		b.used[i] = true
		b.pad[i] = 0 // @note Wipe the byte. A copy that stays around is a copy someone can steal.
	}
	return key, nil
}

func (b *PadBook) left() int {
	n := 0
	for _, u := range b.used {
		if !u {
			n++
		}
	}
	return n
}

func (b *PadBook) seal(message []byte) (int, []byte, error) {
	offset := 0
	for offset < len(b.used) && b.used[offset] {
		offset++ // @note Walk to the first unused byte. The offset travels with the message, in the clear.
	}
	key, err := b.take(offset, len(message))
	if err != nil {
		return 0, nil, err
	}
	return offset, xor(message, key), nil
}

func (b *PadBook) open(offset int, cipher []byte) ([]byte, error) {
	key, err := b.take(offset, len(cipher)) // @note The receiver burns the same bytes on its own copy.
	if err != nil {
		return nil, err
	}
	return xor(cipher, key), nil
}

// @end

func main() {
	// The example pad: 24 fixed bytes so every run prints the same numbers. A real pad comes from a physical random source.
	pad, _ := hex.DecodeString("9c2ed157b3680866e33c5f695d9309b341f3f43c657ce59c")
	message, other := []byte("ATTACK"), []byte("DEFEND")

	// @step lock
	c, _ := encrypt(message, pad)
	fmt.Println("ciphertext     :", hex.EncodeToString(c))
	d, _ := encrypt(c, pad[:len(c)]) // @note XOR with the same bytes undoes itself, so locking and unlocking are one function.
	fmt.Println("decrypted      :", string(d))
	// @end

	// @step fake
	fake := xor(c, other) // @note The key that "proves" the ciphertext says DEFEND. Any message of the same length has one.
	fmt.Println("key for DEFEND :", hex.EncodeToString(fake))
	opened, _ := encrypt(c, fake)
	fmt.Println("opens as       :", string(opened))
	// @end

	// @step short
	if _, err := encrypt(message, pad[:3]); err != nil {
		fmt.Println("short pad      : refused")
	}
	// @end

	// @step send
	alice, bob := NewPadBook(pad), NewPadBook(pad) // @note Each side holds a copy of the same pad.
	for _, text := range [][]byte{message, other} {
		offset, sealed, _ := alice.seal(text)
		read, _ := bob.open(offset, sealed)
		fmt.Println("sent at offset :", offset, "bob read", string(read))
	}
	fmt.Println("bytes left     :", alice.left())
	if _, err := bob.open(0, c); err != nil {
		fmt.Println("used pad again : refused") // @note Replaying the first message, or reusing its bytes, is refused by the receiver too.
	}
	// @end

	// @step reuse
	// The mistake the book prevents: two messages locked with the same pad bytes.
	c1, _ := encrypt(message, pad)
	c2, _ := encrypt(other, pad)
	x := xor(c1, c2) // @note The pad cancels. What is left is the first message XOR the second.
	fmt.Println("c1 xor c2 = m1 xor m2 :", bytes.Equal(x, xor(message, other)))
	fmt.Println("read m2 from m1:", string(xor(x, message))) // @note Anyone who knows or guesses one message reads the other, with no key.
	// @end
}
