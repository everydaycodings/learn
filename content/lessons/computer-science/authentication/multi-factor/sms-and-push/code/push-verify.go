// Push approval, and prompt bombing against it: prompts with and without number matching, a limit on prompts, expiry, single use and a report button.
// Time and random bytes are passed in, so every run prints the same lines. Standard library only.
package main

import "fmt"

const (
	TTL         = 60 // seconds a prompt can be answered
	GAP         = 30 // the attacker logs in again every 30 seconds
	ALICE_GUESS = 42 // the number alice makes up when she has to type one
)

var BYTES = []int{37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76} // one fixed random byte per prompt

// @step pick
func pickNumber(b int) int {
	if b < 180 {
		return 10 + b%90 // @note 256 is not a multiple of 90, so bytes from 180 up are thrown away. Every number from 10 to 99 then has the same chance.
	}
	return 0
}

// @end

// @step server
type Prompt struct {
	number, sentAt int
	status         string
}

type Login struct {
	sent   int
	locked bool
}

func sendPrompt(l *Login, now, b, limit int) (string, *Prompt) {
	if l.locked {
		return "locked", nil // @note After alice reports a prompt, the server stops sending and asks for a password reset.
	}
	if limit > 0 && l.sent >= limit {
		return "limited", nil // @note The limit counts prompts since the last success. NIST SP 800-63B-4 says a verifier should have one.
	}
	number := pickNumber(b)
	if number == 0 {
		return "need-another-byte", nil
	}
	l.sent++
	return "sent", &Prompt{number, now, "pending"}
}

func respond(l *Login, p *Prompt, action string, typed, now int, matching bool) string {
	if p.status != "pending" {
		return "used" // @note One answer per prompt.
	}
	if now-p.sentAt > TTL {
		p.status = "denied"
		return "expired" // @note A prompt that sat for a minute is dead.
	}
	if action == "report" {
		p.status = "reported"
		l.locked = true
		return "reported"
	}
	if action == "deny" {
		p.status = "denied"
		return "denied"
	}
	if matching && typed != p.number {
		p.status = "denied"
		return "wrong-number" // @note Without the number on the login screen, a tap proves nothing.
	}
	p.status = "approved"
	l.sent = 0
	return "approved"
}

// @end

// @step demo
func show(label, value string) { fmt.Printf("%-26s : %s\n", label, value) }

func bombing(matching bool, limit, tapOn int, relay bool) string {
	l := &Login{}
	refused := ""
	for n := 1; n <= len(BYTES); n++ {
		now := (n - 1) * GAP
		res, p := sendPrompt(l, now, BYTES[n-1], limit)
		if res != "sent" {
			return fmt.Sprintf("blocked at prompt %d, alice's phone stayed quiet", n)
		}
		if n != tapOn {
			continue // @note Alice ignores every prompt but one.
		}
		typed := -1
		if matching {
			typed = ALICE_GUESS
			if relay {
				typed = p.number // @note With a relay page the real number is shown to alice, so she can type it.
			}
		}
		r := respond(l, p, "approve", typed, now+5, matching)
		if r == "approved" {
			return fmt.Sprintf("signed in at prompt %d after %d s", n, now)
		}
		refused = fmt.Sprintf("; prompt %d %s: alice typed %d, the number was %d", n, r, typed, p.number)
	}
	return fmt.Sprintf("not signed in after %d prompts%s", len(BYTES), refused)
}

func main() {
	show("no number matching", bombing(false, 0, 7, false))
	show("number matching", bombing(true, 0, 7, false))
	show("limit of 3 prompts", bombing(false, 3, 7, false))
	show("limit of 8 prompts", bombing(false, 8, 7, false))
	show("matching, fake page", bombing(true, 0, 7, true))

	l := &Login{}
	_, p := sendPrompt(l, 0, 37, 0)
	show("approve after 90 s", respond(l, p, "approve", p.number, 90, true))
	_, q := sendPrompt(l, 100, 37, 0)
	show("approve on time", respond(l, q, "approve", q.number, 110, true))
	show("approve the same again", respond(l, q, "approve", q.number, 111, true))
	res, _ := sendPrompt(l, 120, 200, 0)
	show("byte 200", res)
	_, r := sendPrompt(l, 130, 150, 0)
	show("alice reports it", respond(l, r, "report", 0, 135, true))
	res, _ = sendPrompt(l, 160, 88, 0)
	show("next prompt", res)
}

// @end
