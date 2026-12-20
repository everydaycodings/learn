// PBKDF2-HMAC-SHA-256 from scratch (RFC 8018 section 5.2), on top of the language's own HMAC.
package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
)

// @step prf
func prf(password, data []byte) []byte {
	m := hmac.New(sha256.New, password) // @note The "pseudo-random function": HMAC-SHA-256 keyed with the password. 32 bytes out. It is the only hash call in the whole algorithm.
	m.Write(data)
	return m.Sum(nil)
}

// @end

// @step block
func block(password, salt []byte, iterations int, index uint32) []byte {
	idx := binary.BigEndian.AppendUint32(nil, index)
	u := prf(password, append(append([]byte{}, salt...), idx...)) // @note U1: the salt followed by the block number as 4 bytes. Different blocks start from different inputs.
	t := append([]byte{}, u...)                                   // @note T starts as U1 and collects every later U by XOR.
	for i := 1; i < iterations; i++ {                             // @note U1 was the first iteration, so iterations minus one more remain.
		u = prf(password, u) // @note Each U is the HMAC of the one before. This chain cannot be run in parallel: you need U2 to get U3.
		for k := range t {
			t[k] ^= u[k] // @note XOR mixes every U into the answer, so the result depends on every step of the chain.
		}
	}
	return t
}

// @end

// @step derive
func derive(password, salt []byte, iterations, length int) []byte {
	var out []byte
	for index := uint32(1); len(out) < length; index++ { // @note Block numbers start at 1, not 0. One block is 32 bytes, so 64 bytes costs twice the work.
		out = append(out, block(password, salt, iterations, index)...)
	}
	return out[:length] // @note Cut the last block to the length asked for.
}

// @end

func main() {
	// @step check
	const rfc7914 = "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783"
	aliceSalt, _ := hex.DecodeString("5b1e0c7a9d3f42e8a6c1b07d94e2f358") // @note Alice's salt from the salting lesson, so the numbers match.
	mine := derive([]byte("hunter2"), aliceSalt, 1000, 32)
	ok := "WRONG"
	if hex.EncodeToString(derive([]byte("passwd"), []byte("salt"), 1, 64)) == rfc7914 { // @note The published test vector from RFC 7914 section 11.
		ok = "ok"
	}
	fmt.Println("rfc 7914 c=1  :", ok)
	fmt.Println("alice, 1000   :", hex.EncodeToString(mine))
	lib, _ := pbkdf2.Key(sha256.New, "hunter2", aliceSalt, 1000, 32) // @note Always check your own version against a library. Never ship your own.
	same := "False"
	if bytes.Equal(mine, lib) {
		same = "True"
	}
	fmt.Println("library agrees:", same)
	// @end
}
