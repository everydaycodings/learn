// The symmetric-key ratchet from scratch: a chain key, and one HMAC-SHA-256 for each thing it makes.
// One HMAC with the constant 1 gives a message key, one with the constant 2 gives the next chain key (Signal Double Ratchet, section 5.2).
package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

// @step hmac
func mac(key, data []byte) []byte {
	m := hmac.New(sha256.New, key) // @note HMAC-SHA-256 from the standard library. The next lines check it on a published test case.
	m.Write(data)
	return m.Sum(nil)
}

func checkRfc() {
	ok := hex.EncodeToString(mac([]byte("Jefe"), []byte("what do ya want for nothing?"))) == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
	if ok {
		fmt.Println("rfc 4231 case 2 : ok")
	} else {
		fmt.Println("rfc 4231 case 2 : WRONG")
	}
}

// @end

// @step chain
func step(ck []byte) (mk, next []byte) {
	return mac(ck, []byte{1}), mac(ck, []byte{2}) // @note Two different constants give two unrelated-looking outputs from one chain key. With the same constant for both, the message key would also be the next chain key.
}

type key struct{ mk, ck []byte }

func keysFrom(ck []byte, count int) []key {
	out := []key{}
	for n := 0; n < count; n++ {
		mk, next := step(ck)
		out = append(out, key{mk, ck})
		ck = next // @note The old chain key is dropped as soon as the next one exists. That is the whole of forward secrecy for the chain.
	}
	return out
}

// @end

// @step thief
func main() {
	checkRfc()
	s := sha256.Sum256([]byte("ratchet test shared secret")) // stands for the secret the two phones agreed
	start := s[:]
	real := keysFrom(start, 13)
	fmt.Printf("chain key 0     : %x\n", start)
	for n := 0; n < 3; n++ {
		fmt.Printf("message key %d   : %x\n", n, real[n].mk)
	}
	stolen := real[3].ck // @note The thief copies the chain key as it stands after three messages.
	fmt.Printf("chain key 3     : %x\n", stolen)
	theirs := keysFrom(stolen, 10) // @note From the stolen chain key the thief can run the same steps forward.
	later, earlier := true, false
	for i, k := range theirs {
		later = later && bytes.Equal(k.mk, real[3+i].mk)
		for _, r := range real[:3] {
			earlier = earlier || bytes.Equal(k.mk, r.mk)
		}
	}
	yn := func(b bool) string {
		if b {
			return "yes"
		}
		return "no"
	}
	fmt.Println("thief, keys 3 to 12 equal the real ones :", yn(later))
	fmt.Println("thief, any of them equals key 0, 1 or 2 :", yn(earlier)) // @note Going back would mean running HMAC backwards, which nobody knows how to do.
}

// @end
