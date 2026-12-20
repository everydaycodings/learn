// A short key stretched into a long keystream, with a tag that catches changes: AES-256-GCM from Go's standard library.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

// @step setup
type Sender struct {
	gcm     cipher.AEAD
	prefix  uint32 // @note Four bytes that name this sender, so two senders sharing a key never build the same nonce.
	counter uint64
}

func (s *Sender) nonce() []byte {
	n := make([]byte, 12)
	binary.BigEndian.PutUint32(n, s.prefix) // @note 12 bytes: sender, then a counter that only goes up.
	binary.BigEndian.PutUint64(n[4:], s.counter)
	s.counter++ // @note Moves on before anything is sent. This counter lives in memory, so a restart would begin again at 0: real code saves the new value to disk before using the nonce.
	return n
}

func (s *Sender) seal(message []byte) (nonce, sealed []byte) {
	nonce = s.nonce()
	return nonce, s.gcm.Seal(nil, nonce, message, nil)
}

// @end

func xorN(a, b []byte) []byte {
	n := min(len(a), len(b))
	out := make([]byte, n)
	for i := range out {
		out[i] = a[i] ^ b[i]
	}
	return out
}

func main() {
	// The example key: 32 fixed bytes so every run prints the same numbers. A real key comes from crypto/rand.
	key := make([]byte, 32) // @note 32 bytes. This one short key covers a message of any length. A one-time pad would need a key as long as the message.
	for i := range key {
		key[i] = byte(i)
	}
	block, _ := aes.NewCipher(key)
	gcm, _ := cipher.NewGCM(block)
	sender := &Sender{gcm: gcm, prefix: 1}

	// @step long
	longMessage := []byte(strings.Repeat("ATTACK AT DAWN. ", 63)[:1000])
	nonce1, sealed := sender.seal(longMessage)
	fmt.Println("key bytes      :", len(key))
	fmt.Println("message bytes  :", len(longMessage))
	fmt.Println("ciphertext+tag :", len(sealed)) // @note The ciphertext is as long as the message, plus a 16-byte tag.
	opened, _ := gcm.Open(nil, nonce1, sealed, nil)
	fmt.Println("opened intact  :", bytes.Equal(opened, longMessage))
	// @end

	// @step tamper
	forged := append([]byte(nil), sealed...)
	forged[0] ^= 1                                                // @note Flip one bit. With a bare one-time pad this would quietly change the message.
	if _, err := gcm.Open(nil, nonce1, forged, nil); err != nil { // @note The tag no longer matches, so nothing is returned.
		fmt.Println("tampered       : rejected")
	}
	// @end

	// @step nonce
	nonce2 := sender.nonce()
	fmt.Println("nonce 1        :", hex.EncodeToString(nonce1))
	fmt.Println("nonce 2        :", hex.EncodeToString(nonce2)) // @note Never twice under one key: the counter moves on every message.
	// @end

	// @step reuse
	// The mistake. Two messages sealed under the same key and the same nonce, like a pad used twice.
	m1, m2 := []byte("ATTACK THE NORTH BRIDGE AT DAWN"), []byte("HOLD THE RIVER ROAD UNTIL NOON!")
	bad, fresh := sender.nonce(), sender.nonce()
	c1, c2 := gcm.Seal(nil, bad, m1, nil), gcm.Seal(nil, bad, m2, nil)
	x := xorN(c1, c2)[:len(m1)] // @note Same key and nonce, same keystream: it cancels, as the pad did.
	fmt.Println("same nonce, c1 xor c2 = m1 xor m2 :", bytes.Equal(x, xorN(m1, m2)))
	fmt.Println("attacker knows m1, reads m2       :", string(xorN(x, m1)))
	y := xorN(c1, gcm.Seal(nil, fresh, m2, nil))[:len(m1)] // @note A fresh nonce gives a fresh keystream.
	fmt.Println("fresh nonce, attacker reads m2    :", bytes.Equal(xorN(y, m1), m2))
	// @end
}
