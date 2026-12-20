// A small key ring for envelope encryption, with real random keys: encrypt, open, rotate, rewrap, retire.
// AES-GCM and the random bytes come from the standard library. Run it: every attack at the end must print "rejected".
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strings"
)

const (
	nonceLen = 12
	keyLen   = 16
	tagLen   = 16
	wrapped  = nonceLen + keyLen + tagLen
	header   = 1 + wrapped + nonceLen
)

func random(n int) []byte {
	b := make([]byte, n)
	rand.Read(b) // @note The operating system's generator. In Go 1.24 and later it never returns an error.
	return b
}

func gcm(key []byte) cipher.AEAD {
	block, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(block)
	return g
}

func locked(key, aad, data []byte) []byte {
	nonce := random(nonceLen) // @note A fresh random nonce for every call. Safe up to 2^32 calls under one key (NIST SP 800-38D).
	return gcm(key).Seal(nonce, nonce, data, aad)
}

func unlocked(key, aad, blob []byte) []byte {
	out, err := gcm(key).Open(nil, blob[:nonceLen], blob[nonceLen:], aad) // @note The tag is checked first. Nothing comes back if it fails.
	if err != nil {
		return nil
	}
	return out
}

func aadOf(id byte, context string) []byte { return append([]byte{id}, context...) }

// @step ring
type KeyRing struct {
	keys    map[byte][]byte
	primary byte
}

func NewKeyRing() *KeyRing {
	return &KeyRing{keys: map[byte][]byte{1: random(keyLen)}, primary: 1} // @note In production the main keys live in a KMS or HSM and never reach this process. Here they are random bytes in memory.
}

func list(set map[byte]bool) string {
	var ids []int
	for id := range set {
		ids = append(ids, int(id))
	}
	sort.Ints(ids)
	parts := make([]string, len(ids))
	for i, id := range ids {
		parts[i] = fmt.Sprint(id)
	}
	return "[" + strings.Join(parts, ", ") + "]"
}

func (r *KeyRing) ids() string {
	held := map[byte]bool{}
	for id := range r.keys {
		held[id] = true
	}
	return list(held)
}

// @end

// @step encrypt
func (r *KeyRing) Encrypt(context string, plaintext []byte) []byte {
	dek := random(keyLen)                                                                      // @note A new data key for every file, from the operating system's generator.
	w := locked(r.keys[r.primary], aadOf(r.primary, context), dek)                             // @note The key id and the context are bound to the wrapped key.
	return append(append([]byte{r.primary}, w...), locked(dek, []byte(context), plaintext)...) // @note Key id, wrapped key, then the file with its own nonce and tag.
}

// @end

// @step decrypt
func (r *KeyRing) Decrypt(context string, record []byte) ([]byte, string) {
	if len(record) < header+tagLen {
		return nil, "too short to be a record"
	}
	id := record[0]
	kek, ok := r.keys[id]
	if !ok {
		return nil, fmt.Sprintf("key version %d is not in the ring", id) // @note A retired version is gone. The record names it, the ring cannot help.
	}
	dek := unlocked(kek, aadOf(id, context), record[1:1+wrapped])
	if dek == nil {
		return nil, "the wrapped key was rejected"
	}
	plaintext := unlocked(dek, []byte(context), record[1+wrapped:])
	if plaintext == nil {
		return nil, "the file was rejected"
	}
	return plaintext, ""
}

// @end

// @step rotate
func (r *KeyRing) AddKey() byte {
	version := byte(0)
	for id := range r.keys {
		version = max(version, id)
	}
	version++
	r.keys[version] = random(keyLen) // @note Adding a key changes nothing yet: the primary is still the old one.
	return version
}

func (r *KeyRing) MakePrimary(version byte) {
	if _, ok := r.keys[version]; !ok {
		panic("no such version")
	}
	r.primary = version // @note From now on new files use this version. Old ones still open with the version written in them.
}

func (r *KeyRing) Rewrap(context string, record []byte) ([]byte, error) {
	if _, why := r.Decrypt(context, record); why != "" {
		return nil, errors.New(why)
	}
	id := record[0]
	dek := unlocked(r.keys[id], aadOf(id, context), record[1:1+wrapped])
	w := locked(r.keys[r.primary], aadOf(r.primary, context), dek) // @note Only the small data key is wrapped again. The file bytes are not touched.
	return append(append([]byte{r.primary}, w...), record[1+wrapped:]...), nil
}

func (r *KeyRing) Retire(version byte, records [][]byte) error {
	users := 0
	for _, rec := range records {
		if rec[0] == version {
			users++
		}
	}
	if _, held := r.keys[version]; !held || version == r.primary || users > 0 {
		if users > 0 {
			return fmt.Errorf("%d records still use it", users) // @note Never remove a version while something is stored under it.
		}
		return errors.New("not retirable")
	}
	delete(r.keys, version)
	return nil
}

// @end

// @step demo
func main() {
	ring := NewKeyRing()
	type file struct{ context, data string }
	files := map[string]file{
		"ana":   {"cust=ana;file=1", "sunrise on the beach"},
		"ben":   {"cust=ben;file=2", "birthday cake, candles lit"},
		"cy":    {"cust=cy;file=3", "mountain trail in fog"},
		"ana 2": {"cust=ana;file=4", "sunrise again"},
	}
	enc := func(name string) []byte { return ring.Encrypt(files[name].context, []byte(files[name].data)) }
	order := []string{"ana", "ben", "cy"}
	store := map[string][]byte{}
	for _, n := range order {
		store[n] = enc(n)
		fmt.Printf("%-19s: %d bytes, key id %d\n", "sealed "+n, len(store[n]), store[n][0])
	}
	yesNo := func(b bool) string {
		if b {
			return "yes"
		}
		return "no"
	}
	fmt.Println("two seals differ   :", yesNo(!bytes.Equal(enc("ana"), store["ana"]))) // @note Same file, same key, different bytes: the nonces are fresh.
	pt, _ := ring.Decrypt(files["ana"].context, store["ana"])
	fmt.Println("ana opens          :", string(pt))
	backup := store["ana"] // @note A copy that a backup system took before the rotation.

	version := ring.AddKey()
	ring.MakePrimary(version)
	fmt.Printf("%-19s: ring holds %s, primary %d\n", fmt.Sprintf("rotate to v%d", version), ring.ids(), ring.primary)
	pt, _ = ring.Decrypt(files["ana"].context, store["ana"])
	fmt.Println("old ana still opens:", yesNo(pt != nil))
	store["ana 2"] = enc("ana 2")
	order = append(order, "ana 2")
	all := func() [][]byte {
		var out [][]byte
		for _, n := range order {
			out = append(out, store[n])
		}
		return out
	}
	fmt.Println("new upload key id  :", store["ana 2"][0])
	if err := ring.Retire(1, all()); err != nil {
		fmt.Println("retire v1 now      : refused,", err) // @note The guard from the exercises. Three files still name version 1.
	}

	before := map[string][]byte{}
	for n, r := range store {
		before[n] = slices.Clone(r[header:])
	}
	moved, same, now := 0, true, map[byte]bool{}
	for _, n := range order {
		if store[n][0] != ring.primary {
			store[n], _ = ring.Rewrap(files[n].context, store[n])
			moved++
		}
		same = same && bytes.Equal(store[n][header:], before[n])
		now[store[n][0]] = true
	}
	fmt.Printf("rewrapped          : %d records, key ids now %s, locked files unchanged: %s\n", moved, list(now), yesNo(same))

	fmt.Println("-- attacks that must fail --")
	ana, ben := store["ana"], store["ben"]
	verdict := func(_ []byte, why string) string { return "rejected (" + why + ")" }
	fmt.Println("moved to ben's slot:", verdict(ring.Decrypt(files["ben"].context, ana)))                           // @note Ana's whole record read as Ben's file. The context bound to the wrapped key does not match.
	fmt.Println("key id edited to 1 :", verdict(ring.Decrypt(files["ana"].context, append([]byte{1}, ana[1:]...)))) // @note A different version is chosen, and the wrong main key cannot unwrap.
	flipped := slices.Clone(ana)
	flipped[header] ^= 1
	fmt.Println("one bit flipped    :", verdict(ring.Decrypt(files["ana"].context, flipped)))
	swapped := slices.Concat(ana[:1], ben[1:1+wrapped], ana[1+wrapped:])
	fmt.Println("ben's key in ana   :", verdict(ring.Decrypt(files["ana"].context, swapped))) // @note A wrapped key swapped in from another customer's record.

	ring.Retire(1, all())
	fmt.Println("retire v1          : done, ring holds", ring.ids())
	fmt.Println("old backup of ana  :", verdict(ring.Decrypt(files["ana"].context, backup))) // @note A backup older than the rotation needs the version you just retired. A restore test would have caught this.
}

// @end
