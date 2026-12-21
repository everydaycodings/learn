// A small, complete double ratchet (Signal specification) with X25519, HKDF-SHA256, HMAC-SHA256 and AES-128-GCM, on fixed test keys.
// For learning. Real products use libsignal. The listing ends by attacking its own receiver and printing what was refused.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"slices"
)

const maxSkip = 10                       // most keys one message may make us skip
const maxStored = 20                     // most skipped keys kept in all: the oldest goes first
var ad0 = []byte("alice+bob ratchet v1") // stands for the identity keys X3DH puts in the associated data

func mac(key, data []byte) []byte {
	m := hmac.New(sha256.New, key)
	m.Write(data)
	return m.Sum(nil)
}
func cat(p ...[]byte) []byte { return bytes.Join(p, nil) }
func be32(n uint32) []byte   { return binary.BigEndian.AppendUint32(nil, n) }

// @step kdf
func kdfCk(ck []byte) (mk, next []byte) {
	return mac(ck, []byte{1}), mac(ck, []byte{2}) // @note One HMAC with the constant 1 gives the message key, one with 2 gives the next chain key. The chain key then forgets the old one.
}

func kdfRk(rk, dhOut []byte) (newRk, ck []byte) {
	o, _ := hkdf.Key(sha256.New, dhOut, rk, "ratchet root v1", 64) // @note The root key is the salt and the Diffie-Hellman output is the secret. The first 32 bytes are the new root key, the last 32 the new chain key.
	return o[:32], o[32:]
}

// @end

// @step lock
func lockKeys(mk []byte) (key, nonce []byte) {
	o, _ := hkdf.Key(sha256.New, mk, make([]byte, 32), "ratchet message v1", 28) // @note A message key is used once, so a key and a nonce made from it are used once too.
	return o[:16], o[16:]
}

func gcm(key []byte) cipher.AEAD {
	b, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(b)
	return g
}

func seal(mk, pt, ad []byte) []byte {
	key, nonce := lockKeys(mk)
	return gcm(key).Seal(nil, nonce, pt, ad)
}

func open(mk, blob, ad []byte) []byte {
	key, nonce := lockKeys(mk)
	pt, err := gcm(key).Open(nil, nonce, blob, ad)
	if err != nil {
		return nil
	}
	return pt
}

// @end

// @step keys
func publicOf(priv []byte) []byte {
	k, _ := ecdh.X25519().NewPrivateKey(priv)
	return k.PublicKey().Bytes()
}

func dh(priv, pub []byte) []byte {
	k, err := ecdh.X25519().NewPrivateKey(priv)
	if err != nil {
		return nil
	}
	p, err := ecdh.X25519().NewPublicKey(pub)
	if err != nil {
		return nil
	}
	out, err := k.ECDH(p)
	if err != nil || bytes.Equal(out, make([]byte, 32)) {
		return nil // @note A low-order public key gives an all-zero secret that anyone can predict. Refuse it, as RFC 7748 section 6.1 says.
	}
	return out
}

func sha(s string) []byte { h := sha256.Sum256([]byte(s)); return h[:] }
func privOf(who string, i int) []byte {
	return sha(fmt.Sprintf("ratchet test %s key %d", who, i)) // @note Fixed test keys, so every run and every language prints the same bytes. Real code draws fresh private keys from the system's random source.
}

// @end

// @step state
type skipped struct {
	pub string
	n   uint32
	mk  []byte
}
type state struct {
	dhsPriv, dhsPub, dhr, rk, cks, ckr []byte
	ns, nr, pn                         uint32
	skipped                            []skipped
	fresh                              [][]byte
}
type msg struct {
	pub   []byte
	pn, n uint32
	ct    []byte
}

func header(m msg) []byte { return cat(m.pub, be32(m.pn), be32(m.n)) } // @note The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.

func (s state) clone() state {
	s.skipped = slices.Clone(s.skipped)
	s.fresh = slices.Clone(s.fresh)
	return s
}

func initAlice(sk, bobPub []byte, fresh [][]byte) state {
	priv := fresh[0]
	rk, cks := kdfRk(sk, dh(priv, bobPub)) // @note Alice already knows Bob's first public key, so she can make a sending chain before he has said anything.
	return state{dhsPriv: priv, dhsPub: publicOf(priv), dhr: bobPub, rk: rk, cks: cks, fresh: fresh[1:]}
}

func initBob(sk, priv []byte, fresh [][]byte) state {
	return state{dhsPriv: priv, dhsPub: publicOf(priv), rk: sk, fresh: fresh}
}

func fingerprint(s state) string {
	b := cat(s.dhsPriv, s.dhr, s.rk, s.cks, s.ckr, be32(s.ns), be32(s.nr), be32(s.pn))
	for _, k := range s.skipped {
		b = cat(b, []byte(k.pub), be32(k.n), k.mk)
	}
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

// @end

// @step send
func encrypt(s state, pt []byte) (state, msg) {
	t := s.clone()
	mk, next := kdfCk(s.cks)
	m := msg{pub: s.dhsPub, pn: s.pn, n: s.ns}
	t.cks, t.ns = next, t.ns+1               // @note The old chain key is replaced here, and mk is not stored anywhere: after this line the key for this message exists only in this function.
	m.ct = seal(mk, pt, cat(ad0, header(m))) // @note The header goes in as associated data: it is not hidden, but changing it breaks the check.
	return t, m
}

// @end

// @step skip
func skipTo(t *state, until uint32) string {
	if t.ckr == nil {
		return ""
	}
	if uint64(t.nr)+maxSkip < uint64(until) {
		return "too many skipped messages" // @note The header says how far to skip, and anyone can write a header. Without this limit one forged message could make us compute billions of keys.
	}
	for t.nr < until {
		mk, next := kdfCk(t.ckr)
		t.skipped = append(t.skipped, skipped{hex.EncodeToString(t.dhr), t.nr, mk}) // @note A skipped key is kept so the late message can still open. Each one is a key that has not been deleted yet, so it weakens forward secrecy until it is used or dropped.
		if len(t.skipped) > maxStored {
			t.skipped = t.skipped[1:]
		}
		t.ckr, t.nr = next, t.nr+1
	}
	return ""
}

// @end

// @step ratchet
func dhRatchet(t *state, pub []byte) string {
	t.pn, t.ns, t.nr, t.dhr = t.ns, 0, 0, pub
	d1 := dh(t.dhsPriv, pub)
	if d1 == nil {
		return "the Diffie-Hellman result is all zeros"
	}
	t.rk, t.ckr = kdfRk(t.rk, d1)                // @note First the receiving chain, from our old private key and their new public key.
	t.dhsPriv, t.fresh = t.fresh[0], t.fresh[1:] // @note Then a brand new key pair of our own. This is what mixes in a secret the thief of an old state never saw.
	t.dhsPub = publicOf(t.dhsPriv)
	d2 := dh(t.dhsPriv, pub)
	if d2 == nil {
		return "the Diffie-Hellman result is all zeros"
	}
	t.rk, t.cks = kdfRk(t.rk, d2)
	return ""
}

// @end

// @step receive
func decrypt(s state, m msg) (state, []byte, string) {
	t := s.clone() // @note Work on a copy. The real state is replaced only at the very end, and only if the message authenticates.
	refuse := func(e string) (state, []byte, string) { return s, nil, e }
	ad := cat(ad0, header(m))
	for i, k := range t.skipped {
		if k.pub == hex.EncodeToString(m.pub) && k.n == m.n {
			plain := open(k.mk, m.ct, ad)
			if plain == nil {
				return refuse("the check failed")
			}
			t.skipped = slices.Delete(t.skipped, i, i+1) // @note A stored key is used once and then deleted.
			return t, plain, ""
		}
	}
	if t.dhr == nil || !bytes.Equal(m.pub, t.dhr) {
		e := skipTo(&t, m.pn)
		if e == "" {
			e = dhRatchet(&t, m.pub)
		}
		if e != "" {
			return refuse(e)
		}
	}
	if m.n < t.nr {
		return refuse("this message number was already used") // @note A replay lands here: its key was used and deleted.
	}
	if e := skipTo(&t, m.n); e != "" {
		return refuse(e)
	}
	mk, next := kdfCk(t.ckr)
	t.ckr, t.nr = next, t.nr+1
	plain := open(mk, m.ct, ad)
	if plain == nil {
		return refuse("the check failed") // @note A forged message ends here and the caller still holds the old state, untouched.
	}
	return t, plain, ""
}

// @end

// @step demo
func line(name string, plain []byte, e string, s state) {
	got := "opened " + string(plain)
	if plain == nil {
		got = "refused (" + e + ")"
	}
	fmt.Printf("%-26s: %s, stored keys %d\n", name, got, len(s.skipped))
}

func main() {
	sk := sha("ratchet test shared secret") // stands for the secret X3DH or PQXDH agreed
	var af, bf [][]byte
	for i := 1; i <= 4; i++ {
		af, bf = append(af, privOf("alice", i)), append(bf, privOf("bob", i))
	}
	alice := initAlice(sk, publicOf(privOf("bob", 0)), af)
	bob := initBob(sk, privOf("bob", 0), bf)
	chat := [][2]string{{"A", "hi bob"}, {"A", "lunch at noon?"}, {"B", "yes, noon works"}, {"B", "see you at the cafe"}, {"A", "on my way"}, {"A", "running 5 minutes late"}, {"B", "no problem"}, {"A", "arrived"}}
	var first []msg
	for i, c := range chat {
		var m msg
		var plain []byte
		who := "alice -> bob"
		if c[0] == "A" {
			alice, m = encrypt(alice, []byte(c[1]))
			bob, plain, _ = decrypt(bob, m)
		} else {
			who = "bob -> alice"
			bob, m = encrypt(bob, []byte(c[1]))
			alice, plain, _ = decrypt(alice, m)
		}
		first = append(first, m)
		fmt.Printf("%d %s  pub %x pn %d n %d  ct %x  opened: %s\n", i+1, who, m.pub[:4], m.pn, m.n, m.ct[:4], plain)
	}

	// Alice sends four more. Number 4 arrives first, number 2 never arrives.
	names := []string{"one", "two", "three", "four"}
	var later []msg
	for _, w := range names {
		var m msg
		alice, m = encrypt(alice, []byte(w))
		later = append(later, m)
	}
	for _, i := range []int{3, 0, 2} {
		var plain []byte
		var e string
		bob, plain, e = decrypt(bob, later[i])
		line("delivered "+names[i], plain, e, bob)
	}

	kept := fingerprint(bob)
	_, fifth := encrypt(alice, []byte("five"))
	forged := fifth
	forged.ct = slices.Clone(fifth.ct)
	forged.ct[0] ^= 1
	changed, huge, zero := fifth, fifth, fifth
	changed.n, huge.n = fifth.n+1, 1000000
	zero.pub, zero.pn = make([]byte, 32), 0
	attacks := []struct {
		name string
		m    msg
	}{{"replay of three", later[2]}, {"replay of message 1", first[0]}, {"forged message", forged}, {"changed number in header", changed}, {"n = 1000000", huge}, {"all-zero public key", zero}}
	for _, a := range attacks {
		s, plain, e := decrypt(bob, a.m)
		result, same := "ACCEPTED", "NO"
		if plain == nil {
			result = "refused (" + e + ")"
		}
		if fingerprint(s) == kept {
			same = "yes"
		}
		fmt.Printf("%-26s: %s, state unchanged: %s\n", a.name, result, same)
	}
	s, plain, e := decrypt(bob, fifth)
	line("genuine five", plain, e, s)
}

// @end
