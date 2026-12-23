// A toy license decision service: check a signed entitlement token, look up the rental, count streams, and print the policy
// a license would carry. Wrapping the key for the device is the DRM vendor's job and is not here. A toy of our own.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"
)

const (
	secret         = "lighthouse-demo-secret"           // shared by the service's backend and its license server
	keySD          = "7c745cac571cf7d74128e25c83c9a84e" // Lighthouse, audio and standard definition
	keyHD          = "5b1d8e47a0c3f6928d4e1b7a6c0f3592" // Lighthouse, high definition
	keyHarbour     = "c3a1f07e92b64d58a0e7314b9d26c8f5" // another film
	t0             = 1798000000                         // 23 December 2026, 04:26:40 UTC
	startWindow    = 30 * 86400                         // 30 days to press play
	playWindow     = 48 * 3600                          // 48 hours once started
	licenseTTL     = 6 * 3600                           // a streaming license lasts at most 6 hours, then the player renews
	streamLimit    = 4
	sessionTimeout = 120 // seconds without a heartbeat before a stream stops counting
)

var film = map[string]string{keySD: "lighthouse", keyHD: "lighthouse", keyHarbour: "harbour"}
var track = map[string]string{keySD: "audio+sd", keyHD: "hd", keyHarbour: "audio+sd"}
var level = map[string]string{ // L1: keys and decoding in hardware. L3: software only.
	"alice-phone": "L1", "alice-tv": "L1", "alice-tablet": "L1", "alice-laptop": "L3", "alice-pc": "L3", "bob-tv": "L1",
	"dan-tablet": "L1", "carol-phone": "L1", "erin-phone": "L1", "mallory-pc": "L3",
}

// @step token
func mac(payload string) string {
	h := hmac.New(sha256.New, []byte(secret))
	h.Write([]byte(payload)) // @note HMAC-SHA-256 over the text of the claims. Only the backend and the license server know the secret.
	return hex.EncodeToString(h.Sum(nil))
}

func mint(user, kid, device string, exp int64, jti string) string {
	p := strings.Join([]string{user, kid, device, strconv.FormatInt(exp, 10), jti}, "|") // @note The claims: who, which film (by its key ID), which device, when it stops, and a unique token ID.
	return p + "." + mac(p)
}

func verify(token string, now int64) ([]string, string) {
	dot := strings.LastIndex(token, ".")
	if dot < 0 {
		return nil, "bad token"
	}
	f := strings.Split(token[:dot], "|")
	if len(f) != 5 {
		return nil, "bad token"
	}
	exp, err := strconv.ParseInt(f[3], 10, 64)
	if err != nil || exp < 0 {
		return nil, "bad token"
	}
	if !hmac.Equal([]byte(mac(token[:dot])), []byte(token[dot+1:])) { // @note Constant-time comparison: hmac.Equal takes the same time wherever the first difference is.
		return nil, "bad signature"
	}
	if now >= exp { // @note The token is valid for the seconds before exp. At exp it is already over.
		return nil, "token expired"
	}
	return f, ""
}

// @end

type rental struct {
	rentedAt  int64
	firstPlay int64 // 0 means not started
}

var rentals = map[string]*rental{ // user|film
	"alice|lighthouse": {t0 - 2*86400, 0},
	"carol|lighthouse": {t0 - startWindow, 0},
	"erin|lighthouse":  {t0 - startWindow + 1, 0},
	"dan|lighthouse":   {t0 - 10*86400, 0},
}
var sessions = map[string]int64{} // user|device -> last heartbeat
var revoked = map[string]bool{}   // token IDs of users who logged out

// @step rental
func rentalOpen(r *rental, now int64) bool {
	if r.firstPlay == 0 {
		return now < r.rentedAt+startWindow // @note Not started yet: 30 days from renting. At the 30-day second it is over.
	}
	return now < r.firstPlay+playWindow // @note Started: 48 hours from the first play. The clock does not stop when the film is paused.
}

// @end

// @step streams
func streamsInUse(user, device string, now int64) int {
	n := 0
	for k, last := range sessions {
		if strings.HasPrefix(k, user+"|") && k != user+"|"+device && now-last < sessionTimeout { // @note Only streams with a recent heartbeat count, and the asking device never counts against itself, so a renewal is not a new stream.
			n++
		}
	}
	return n
}

// @end

// @step decide
func decide(token, device string, wanted []string, now int64, offline bool) string {
	f, why := verify(token, now)
	if f == nil {
		return "refused: " + why
	}
	user, kid, jti := f[0], f[1], f[4]
	if revoked[jti] {
		return "refused: token revoked" // @note A blacklist of logged-out token IDs. Short expiry does most of the work; this covers the minutes left.
	}
	if f[2] != device {
		return "refused: token is for another device" // @note The token names a device, so a stolen token does not work on another one.
	}
	fl, known := film[kid]
	other := len(wanted) == 0
	for _, k := range wanted {
		if film[k] != fl {
			other = true
		}
	}
	if !known || other {
		return "refused: token is for another film"
	}
	lv, ok := level[device]
	if !ok {
		return "refused: unknown device"
	}
	r := rentals[user+"|"+fl]
	if r == nil {
		return "refused: not entitled" // @note Entitlement comes from the service's own records, not from the token alone.
	}
	if !rentalOpen(r, now) {
		return "refused: rental window over"
	}
	if !offline && streamsInUse(user, device, now) >= streamLimit {
		return "refused: too many streams"
	}
	var names []string
	for _, k := range wanted {
		if k != keyHD || lv == "L1" { // @note High definition only for hardware-backed devices. A software device still gets the other key.
			names = append(names, track[k])
		}
	}
	// @end
	// @step policy
	start := now
	if r.firstPlay != 0 {
		start = r.firstPlay
	}
	left := start + playWindow - now // @note Seconds of rental left. If the film has not started, a streaming license starts the 48 hours now.
	license, playback := min(licenseTTL, left), min(licenseTTL, left)
	if offline { // @note A download must outlast the trip, a stream renews every few hours. The last license is cut to the seconds left.
		license, playback = left, left
		if r.firstPlay == 0 {
			license, playback = r.rentedAt+startWindow-now, playWindow // @note An offline license that has not started gives the player 48 hours from its first play, counted on the device.
		}
	} else {
		sessions[user+"|"+device] = now // @note Only a successful streaming request records a stream and starts the rental clock.
		if r.firstPlay == 0 {
			r.firstPlay = now
		}
	}
	p := "no"
	if offline {
		p = "yes"
	}
	return fmt.Sprintf("ok: license=%d playback=%d persistent=%s keys=%s", license, playback, p, strings.Join(names, ","))
}

// @end

func show(label, text string) { fmt.Printf("%-36s: %s\n", label, text) }

var both = []string{keySD, keyHD}

func ask(label, token, device string, now int64, wanted []string, offline bool) {
	show(label, decide(token, device, wanted, now, offline))
}
func t(user, device string, now int64, jti, kid string) string {
	return mint(user, kid, device, now+300, jti)
}

func main() {
	h := hmac.New(sha256.New, []byte("Jefe"))
	h.Write([]byte("what do ya want for nothing?"))
	show("hmac test (RFC 4231 case 2)", hex.EncodeToString(h.Sum(nil)))
	ask("alice, phone, first play", t("alice", "alice-phone", t0, "a1", keySD), "alice-phone", t0, both, false)
	ask("alice, laptop (software only)", t("alice", "alice-laptop", t0+10, "a2", keySD), "alice-laptop", t0+10, both, false)
	ask("alice, tv", t("alice", "alice-tv", t0+20, "a3", keySD), "alice-tv", t0+20, both, false)
	ask("alice, tablet", t("alice", "alice-tablet", t0+30, "a4", keySD), "alice-tablet", t0+30, both, false)
	ask("alice, pc: the fifth stream", t("alice", "alice-pc", t0+40, "a5", keySD), "alice-pc", t0+40, both, false)
	ask("fifth stream, phone 119 s old", t("alice", "alice-pc", t0+119, "a6", keySD), "alice-pc", t0+119, both, false)
	ask("fifth stream, phone 120 s old", t("alice", "alice-pc", t0+120, "a7", keySD), "alice-pc", t0+120, both, false)
	ask("alice, laptop renews", t("alice", "alice-laptop", t0+125, "a8", keySD), "alice-laptop", t0+125, both, false)
	ask("alice, tv, offline copy", t("alice", "alice-tv", t0+130, "a9", keySD), "alice-tv", t0+130, both, true)
	ask("dan, tablet, offline, not started", t("dan", "dan-tablet", t0, "d1", keySD), "dan-tablet", t0, both, true)
	ask("carol, rented exactly 30 days ago", t("carol", "carol-phone", t0, "c1", keySD), "carol-phone", t0, both, false)
	ask("erin, rented 30 days less 1 s", t("erin", "erin-phone", t0, "e1", keySD), "erin-phone", t0, both, false)
	ask("tablet, token ends next second", mint("alice", keySD, "alice-tablet", t0+400, "a10"), "alice-tablet", t0+399, both, false)
	ask("tablet, token ends this second", mint("alice", keySD, "alice-tablet", t0+400, "a11"), "alice-tablet", t0+400, both, false)
	ask("token for Harbour, Lighthouse keys", t("alice", "alice-phone", t0+410, "a12", keyHarbour), "alice-phone", t0+410, both, false)
	good := t("alice", "alice-phone", t0+420, "a13", keySD)
	ask("token edited to say mallory", strings.Replace(good, "alice|", "mallory|", 1), "alice-phone", t0+420, both, false)
	ask("alice's phone token on her pc", good, "alice-pc", t0+420, both, false)
	out1 := t("alice", "alice-phone", t0+430, "x9", keySD)
	ask("phone, before logging out", out1, "alice-phone", t0+430, both, false)
	revoked["x9"] = true // alice logs out
	ask("same token, after logging out", out1, "alice-phone", t0+431, both, false)
	ask("signed token, user has no rental", t("mallory", "mallory-pc", t0+440, "m1", keySD), "mallory-pc", t0+440, both, false)
	ask("signed token, unknown device", t("alice", "alice-fridge", t0+450, "a14", keySD), "alice-fridge", t0+450, both, false)
	ask("phone, 1 s before the 48 h mark", t("alice", "alice-phone", t0+playWindow-1, "a15", keySD), "alice-phone", t0+playWindow-1, both, false)
	ask("phone, at the 48 h mark", t("alice", "alice-phone", t0+playWindow, "a16", keySD), "alice-phone", t0+playWindow, both, false)
}
