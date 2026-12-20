// A key, a reset token and a fair die from crypto/rand, which uses the operating system's secure generator.
package main

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math/big"
)

func main() {
	// @step key
	key := make([]byte, 32)
	rand.Read(key) // @note Since Go 1.24 Read never returns an error: it fills the slice or stops the program. Before 1.24, check the error.
	// @end

	// @step reset
	t := make([]byte, 16) // @note 16 random bytes are 128 bits.
	rand.Read(t)
	o := make([]byte, 16)
	rand.Read(o)
	token := "rst_" + hex.EncodeToString(t) // @note Hex writes each byte as two characters. The rst_ prefix is only a label.
	other := "rst_" + hex.EncodeToString(o)
	// @end

	// @step die
	lowest, highest := 6, 1
	for i := 0; i < 600; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(6)) // @note Int returns a uniform value from 0 to max-1, says its documentation. Add 1 for faces 1 to 6.
		if err != nil {
			panic(err)
		}
		roll := int(n.Int64()) + 1
		lowest, highest = min(lowest, roll), max(highest, roll)
	}
	// @end

	// @step demo
	fmt.Println("key          :", len(key), "bytes")
	fmt.Println("reset token  :", len(token), "characters, prefix", token[:4])
	same := map[bool]string{true: "differ", false: "SAME"} // @note Two equal tokens would mean the generator is broken, so we print the fact.
	fmt.Println("two tokens   :", same[token != other])
	fmt.Println("die rolls    :", 600, "rolls, lowest", lowest, "highest", highest)
	// @end
}
