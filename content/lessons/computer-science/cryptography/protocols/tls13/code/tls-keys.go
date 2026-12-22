// TLS 1.3 key schedule, recomputed from the published trace in RFC 8448 section 3 ("Simple 1-RTT Handshake"). Standard library only.
// Run with: go run tls-keys.go
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

// @step inputs
var (
	clientPrivate        = unhex("49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005") // @note The client's X25519 private key from the RFC. A test value: never use it for anything real.
	serverPublic         = unhex("c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f") // @note The server's key share, read from its ServerHello.
	clientHello          = unhex("010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001") // @note The whole ClientHello message, 196 bytes, with its type and length at the front.
	serverHello          = unhex("020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304") // @note The whole ServerHello, 90 bytes.
	hashToCertVerify     = unhex("edb7725fa7a3473b031ec8ef65a2485493900138a2b91291407d7951a06110ed") // @note SHA-256 of ClientHello through CertificateVerify. The server's Finished is a MAC over it.
	hashToServerFinished = unhex("9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13") // @note SHA-256 of ClientHello through the server's Finished, as printed in the RFC. The application keys come from it.
	record               = unhex("1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4") // @note The first locked record the client sends after the handshake: 72 bytes.
)

// @end

// @step helpers
func hmac256(key, msg []byte) []byte {
	m := hmac.New(sha256.New, key)
	m.Write(msg)
	return m.Sum(nil)
}

func expandLabel(secret []byte, label string, context []byte, length int) []byte {
	full := append([]byte("tls13 "), label...)
	info := append([]byte{byte(length >> 8), byte(length), byte(len(full))}, full...) // @note The HkdfLabel: the wanted length in two bytes, the label with "tls13 " in front, then the context, each with its own length byte.
	info = append(info, byte(len(context)))
	info = append(info, context...)
	return hmac256(secret, append(info, 1))[:length] // @note HKDF-Expand for 32 bytes or fewer is a single HMAC over info plus the counter byte 1. Enough for everything here.
}

func deriveSecret(secret []byte, label string, transcriptHash []byte) []byte {
	return expandLabel(secret, label, transcriptHash, 32) // @note Derive-Secret is Expand-Label with the transcript hash as the context.
}

// @end

func sum(b []byte) []byte { h := sha256.Sum256(b); return h[:] }

func main() {
	// @step shared
	priv, _ := ecdh.X25519().NewPrivateKey(clientPrivate)
	peer, _ := ecdh.X25519().NewPublicKey(serverPublic)
	shared, _ := priv.ECDH(peer)
	fmt.Println("shared:", hex.EncodeToString(shared)) // @note The same 32 bytes the server gets from its private key and the client's key share.
	// @end

	// @step handshake
	empty := sum(nil)
	early := hmac256(make([]byte, 32), make([]byte, 32)) // @note Extract with no pre-shared key: HMAC(salt = 32 zero bytes, input = 32 zero bytes).
	handshake := hmac256(deriveSecret(early, "derived", empty), shared) // @note The shared secret enters here, as the Extract input. The salt is the previous secret, passed through "derived".
	fmt.Println("handshake secret:", hex.EncodeToString(handshake))
	hellos := sum(append(append([]byte{}, clientHello...), serverHello...))
	sHs := deriveSecret(handshake, "s hs traffic", hellos) // @note The label says which secret, and the hash of both hellos ties it to this conversation.
	fmt.Println("s hs traffic:", hex.EncodeToString(sHs))
	// @end

	// @step traffic
	sKey := expandLabel(sHs, "key", nil, 16) // @note An AES-128 key: 16 bytes.
	sIv := expandLabel(sHs, "iv", nil, 12)   // @note The static part of the nonce: 12 bytes.
	fmt.Println("s hs key:", hex.EncodeToString(sKey))
	fmt.Println("s hs iv:", hex.EncodeToString(sIv))
	// @end

	// @step finished
	finishedKey := expandLabel(sHs, "finished", nil, 32) // @note A separate key, so the Finished MAC never uses the traffic key itself.
	verifyData := hmac256(finishedKey, hashToCertVerify)  // @note The server proves it knows the handshake secret and saw the same conversation.
	fmt.Println("server finished:", hex.EncodeToString(verifyData))
	// @end

	// @step application
	mainSecret := hmac256(deriveSecret(handshake, "derived", empty), make([]byte, 32)) // @note The second Extract has nothing new to add, so its input is 32 zero bytes.
	fmt.Println("main secret:", hex.EncodeToString(mainSecret))
	cAp := deriveSecret(mainSecret, "c ap traffic", hashToServerFinished)
	cKey := expandLabel(cAp, "key", nil, 16)
	cIv := expandLabel(cAp, "iv", nil, 12)
	fmt.Println("c ap traffic:", hex.EncodeToString(cAp))
	fmt.Println("c ap key:", hex.EncodeToString(cKey))
	fmt.Println("c ap iv:", hex.EncodeToString(cIv))
	// @end

	// @step record
	openRecord := func(seq uint64, rec []byte) ([]byte, bool) {
		nonce := append([]byte{}, cIv...)
		for i := 0; i < 8; i++ {
			nonce[4+i] ^= byte(seq >> (56 - 8*i)) // @note The record number, as 8 bytes padded on the left to 12, XORed into the IV.
		}
		block, _ := aes.NewCipher(cKey)
		gcm, _ := cipher.NewGCM(block)
		inner, err := gcm.Open(nil, nonce, rec[5:], rec[:5]) // @note The 5-byte header is authenticated but not encrypted. One flipped bit anywhere fails the tag.
		if err != nil {
			return nil, false
		}
		n := len(inner)
		for n > 0 && inner[n-1] == 0 { // @note Padding is zeros, and the content type is the last byte that is not zero.
			n--
		}
		return inner[:n], true
	}
	verdict := func(ok bool) string {
		if ok {
			return "accepted"
		}
		return "rejected"
	}
	inner, _ := openRecord(0, record)
	fmt.Printf("record 0: type %d, content %s\n", inner[len(inner)-1], hex.EncodeToString(inner[:len(inner)-1]))
	tampered := append([]byte{}, record...)
	tampered[20] ^= 1
	_, ok := openRecord(0, tampered)
	fmt.Println("one bit flipped:", verdict(ok))
	_, ok = openRecord(1, record)
	fmt.Println("sequence 1:", verdict(ok))
	// @end
}
