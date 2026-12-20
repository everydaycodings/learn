// Envelope encryption around AES-GCM: a stored record, a key ring, rewrapping and the retire check.
// The standard library supplies AES-GCM. Everything around it is written here.
// Every key and nonce below is a DEMO value written as readable text. A real key is random bytes.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"fmt"
	"slices"
)

const (
	nonceLen = 12
	keyLen   = 16
	tagLen   = 16
	wrapped  = nonceLen + keyLen + tagLen // 44 bytes: nonce, locked data key, tag
	header   = 1 + wrapped + nonceLen     // 57 bytes before the locked file
)

type Ring struct {
	primary byte
	keys    map[byte][]byte
}

// @step aead
func gcm(key []byte) cipher.AEAD {
	block, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(block)
	return g
}

func seal(key, nonce, aad, data []byte) []byte {
	return gcm(key).Seal(nil, nonce, data, aad) // @note The locked bytes with the 16-byte tag on the end.
}

func unseal(key, nonce, aad, locked []byte) []byte {
	out, err := gcm(key).Open(nil, nonce, locked, aad)
	if err != nil {
		return nil // @note A wrong key, nonce or associated data, or one changed byte, all end here. Nothing is returned.
	}
	return out
}

// @end

// @step wrap
func wrapAad(keyID byte, context string) []byte {
	return append([]byte{keyID}, context...) // @note The key version and the context are bound to the wrapped key.
}

func dataAad(context string) []byte {
	return []byte(context) // @note The file is bound to its context only. The version is left out, because rewrapping changes it and must not touch the file.
}

func wrapKey(kek []byte, keyID byte, context string, dek, nonce []byte) []byte {
	return append(slices.Clone(nonce), seal(kek, nonce, wrapAad(keyID, context), dek)...) // @note The nonce is stored in front: 12 + 16 + 16 = 44 bytes.
}

func unwrapKey(kek []byte, keyID byte, context string, w []byte) []byte {
	return unseal(kek, w[:nonceLen], wrapAad(keyID, context), w[nonceLen:])
}

// @end

// @step ring
func chooseKey(r Ring, use string, keyID byte) int {
	if use == "write" {
		if _, ok := r.keys[r.primary]; ok {
			return int(r.primary) // @note New work always goes to the primary. A version that was only added is not the primary.
		}
		return -1
	}
	if _, ok := r.keys[keyID]; ok {
		return int(keyID) // @note Old records go to the version written inside them.
	}
	return -1
}

func canRetire(r Ring, keyID byte, used []byte) bool {
	_, held := r.keys[keyID]
	return held && keyID != r.primary && !slices.Contains(used, keyID) // @note Three reasons to say no: not held, still primary, or a record still names it.
}

// @end

// @step record
func sealRecord(r Ring, dek, plaintext []byte, context string, wrapNonce, dataNonce []byte) []byte {
	id := byte(chooseKey(r, "write", 0))
	out := append([]byte{id}, wrapKey(r.keys[id], id, context, dek, wrapNonce)...)
	out = append(out, dataNonce...)
	return append(out, seal(dek, dataNonce, dataAad(context), plaintext)...) // @note Stored as key id, wrapped key, file nonce, locked file with its tag.
}

type Parsed struct {
	keyID                  byte
	wrapped, dataNonce, ct []byte
}

func parseRecord(rec []byte) *Parsed {
	if len(rec) < header+tagLen {
		return nil
	}
	return &Parsed{rec[0], rec[1 : 1+wrapped], rec[1+wrapped : header], rec[header:]} // @note Key id, wrapped key, file nonce, and the locked file with its tag.
}

func openRecord(r Ring, rec []byte, context string) ([]byte, string) {
	p := parseRecord(rec)
	if p == nil {
		return nil, "too short to be a record"
	}
	if chooseKey(r, "read", p.keyID) < 0 {
		return nil, fmt.Sprintf("key version %d is not in the ring", p.keyID)
	}
	dek := unwrapKey(r.keys[p.keyID], p.keyID, context, p.wrapped)
	if dek == nil {
		return nil, "the wrapped key was rejected"
	}
	plaintext := unseal(dek, p.dataNonce, dataAad(context), p.ct)
	if plaintext == nil {
		return nil, "the file was rejected"
	}
	return plaintext, ""
}

// @end

// @step rewrap
func rewrap(r Ring, rec []byte, context string, wrapNonce []byte) []byte {
	if pt, _ := openRecord(r, rec, context); pt == nil { // @note Opening first proves the record is genuine and the context is right.
		return nil
	}
	p := parseRecord(rec)
	dek := unwrapKey(r.keys[p.keyID], p.keyID, context, p.wrapped)
	id := byte(chooseKey(r, "write", 0))
	out := append([]byte{id}, wrapKey(r.keys[id], id, context, dek, wrapNonce)...) // @note Only the small wrapped key is made again, under the primary and with a new nonce.
	out = append(out, p.dataNonce...)
	return append(out, p.ct...) // @note The locked file is copied untouched: no file is read or rewritten.
}

// @end

// @step demo
func nonce(kind string, n int) []byte {
	return []byte(fmt.Sprintf("%snonce-%02d", kind, n)) // @note DEMO nonces, so every language prints the same bytes. Real nonces are random.
}

func main() {
	kekV1, kekV2 := []byte("kek-v1-demo-only"), []byte("kek-v2-demo-only") // @note DEMO ONLY. Readable text so you can see them. Real keys are random.
	names := []string{"ana", "ben", "cy"}
	dek := map[string][]byte{"ana": []byte("dek-ana-demo-001"), "ben": []byte("dek-ben-demo-002"), "cy": []byte("dek-cy-demo-0003")}
	photo := map[string]string{"ana": "sunrise on the beach", "ben": "birthday cake, candles lit", "cy": "mountain trail in fog"}
	context := map[string]string{"ana": "cust=ana;file=1", "ben": "cust=ben;file=2", "cy": "cust=cy;file=3"}

	v1 := Ring{1, map[byte][]byte{1: kekV1}}
	both := Ring{2, map[byte][]byte{1: kekV1, 2: kekV2}}
	records := map[string][]byte{}
	for i, c := range names {
		records[c] = sealRecord(v1, dek[c], []byte(photo[c]), context[c], nonce("wrap", i+1), nonce("data", i+1))
	}

	ana := records["ana"]
	fmt.Printf("ana record       : %x\n", ana)
	pt, _ := openRecord(v1, ana, context["ana"])
	fmt.Println("ana opens        :", string(pt))
	_, why := openRecord(v1, ana, context["ben"]) // @note The same bytes, read as Ben's file. The context is bound to the wrapped key, so it is refused.
	fmt.Printf("in ben's slot    : rejected (%s)\n", why)
	ana2 := rewrap(both, ana, context["ana"], nonce("wrap", 11))
	fmt.Printf("ana rewrapped    : %x\n", ana2)
	same := "no"
	if bytes.Equal(ana2[header:], ana[header:]) {
		same = "yes"
	}
	fmt.Println("locked file same :", same)
	_, why = openRecord(v1, ana2, context["ana"]) // @note The old main key alone cannot open a record that now names version 2.
	fmt.Printf("v1 key on it     : rejected (%s)\n", why)
	used := []byte{ana2[0], records["ben"][0], records["cy"][0]}
	left := 0
	for _, u := range used {
		if u == 1 {
			left++
		}
	}
	verdict := "no"
	if canRetire(both, 1, used) {
		verdict = "yes"
	}
	fmt.Printf("retire v1 now    : %s, %d records still use it\n", verdict, left) // @note Two records still name version 1.
	used = []byte{ana2[0], rewrap(both, records["ben"], context["ben"], nonce("wrap", 12))[0], rewrap(both, records["cy"], context["cy"], nonce("wrap", 13))[0]}
	if canRetire(both, 1, used) {
		fmt.Println("retire v1 later  : yes, no record names it")
	} else {
		fmt.Println("retire v1 later  : no")
	}
}

// @end
