// A model of a SAML 2.0 login: a signed assertion and the checks an app runs, in order. Not real XML: use a maintained SAML library in production. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"
)

const idp = "https://login.example.com/idp"        // the identity provider's entity ID
const sp = "https://app.example.com/saml/metadata" // our entity ID: the audience an assertion must name
const acs = "https://app.example.com/saml/acs"     // our assertion consumer service: where the response is posted
const key = "idp-signing-key-4f9a2c"               // a MODEL: real SAML signs with the IdP's RSA or ECDSA private key and checks with its public key
const now = 1700000000                             // the moment the assertion is made
const arrives = now + 5                            // the moment it reaches the app
const skew = 30                                    // seconds of slack for clocks that disagree
const req = "_9d2e41"                              // the AuthnRequest alice's login started with

// @step parse
type El struct {
	depth int
	name  string
	attrs [][2]string
}

// One element per line, two spaces per level, then name key=value ... Anything else is refused.
func parse(text string) []El {
	var els []El
	for _, raw := range strings.Split(text, "\n") {
		if strings.TrimSpace(raw) == "" {
			continue
		}
		indent := len(raw) - len(strings.TrimLeft(raw, " "))
		words := strings.Split(strings.TrimSpace(raw), " ")
		depth := indent / 2
		tooDeep := (len(els) == 0 && depth > 0) || (len(els) > 0 && depth > els[len(els)-1].depth+1)
		el := El{depth: depth, name: words[0]}
		for _, w := range words[1:] {
			k, v, ok := strings.Cut(w, "=")
			if !ok {
				return nil // @note A line that is not well formed makes the whole document invalid.
			}
			el.attrs = append(el.attrs, [2]string{k, v})
		}
		if indent%2 != 0 || tooDeep {
			return nil
		}
		els = append(els, el)
	}
	return els
}

func end(els []El, i int) int {
	j := i + 1
	for j < len(els) && els[j].depth > els[i].depth { // @note An element owns every line below it that is indented further.
		j++
	}
	return j
}

func attr(e El, k string) (string, bool) {
	for _, kv := range e.attrs {
		if kv[0] == k {
			return kv[1], true
		}
	}
	return "", false
}

// The attribute k of the first element called name below element i.
func get(els []El, i int, name, k string) (string, bool) {
	for j := i + 1; j < end(els, i); j++ {
		if els[j].name == name {
			return attr(els[j], k)
		}
	}
	return "", false
}

// @end

// @step canon
func line(e El, base int) string {
	parts := []string{e.name}
	for _, kv := range e.attrs {
		parts = append(parts, kv[0]+"="+kv[1])
	}
	return strings.Repeat("  ", e.depth-base) + strings.Join(parts, " ")
}

// The exact text a signature covers: element i and everything below it, the Signature inside it left out.
func canon(els []El, i int) string {
	var out []string
	for j := i; j < end(els, i); j++ {
		if j > i && els[j].name == "Signature" {
			j = end(els, j) - 1 // @note The enveloped-signature rule: a signature never covers itself.
			continue
		}
		out = append(out, line(els[j], els[i].depth)) // @note The indent is counted from this element, so moving it deeper changes nothing.
	}
	return strings.Join(out, "\n")
}

// @end

// @step sign
func digestOf(text string) string {
	sum := sha256.Sum256([]byte(text)) // @note Step one of XML-DSig: a hash of the exact referenced element.
	return hex.EncodeToString(sum[:])
}

func sign(info string) string {
	mac := hmac.New(sha256.New, []byte(key))
	mac.Write([]byte(info)) // @note Step two: sign the small SignedInfo that holds the reference and the digest, not the document.
	return hex.EncodeToString(mac.Sum(nil))
}

// @end

// @step issue
type Opts struct {
	id, name, role, audience, recipient, irt string
	at                                       int
	noIrt                                    bool
}

// What the identity provider sends: a response holding one assertion, with its signature inside it.
func issue(o Opts) string {
	pick := func(v, d string) string {
		if v == "" {
			return d
		}
		return v
	}
	id, name, role := pick(o.id, "_a81c05"), pick(o.name, "alice@example.com"), pick(o.role, "editor")
	audience, recipient, irt := pick(o.audience, sp), pick(o.recipient, acs), pick(o.irt, req)
	at := now
	if o.at != 0 {
		at = o.at
	}
	off := at + 240
	conf, resp := "", "Response ID=_b30c77"
	if !o.noIrt {
		conf, resp = " InResponseTo="+irt, resp+" InResponseTo="+irt
	}
	body := []string{
		"Assertion ID=" + id,
		"  Issuer Value=" + idp,
		"  Subject NameID=" + name,
		fmt.Sprintf("    SubjectConfirmationData Recipient=%s NotOnOrAfter=%d%s", recipient, off, conf),
		fmt.Sprintf("  Conditions NotBefore=%d NotOnOrAfter=%d", at-60, off),
		"    Audience Value=" + audience,
		fmt.Sprintf("  AuthnStatement AuthnInstant=%d", at-10),
		"  Attribute Name=role Value=" + role,
	}
	digest := digestOf(canon(parse(strings.Join(body, "\n")), 0)) // @note Hash the assertion first, without any signature in it.
	signature := "  Signature Reference=" + id + " Digest=" + digest + " SignatureValue=" + sign("Reference="+id+";Digest="+digest)
	lines := []string{resp + " Destination=" + acs}
	for _, l := range append([]string{body[0], signature}, body[1:]...) { // @note Then put the signature inside the assertion, as its first child.
		lines = append(lines, "  "+l)
	}
	return strings.Join(lines, "\n")
}

// @end

// @step verify
type Row struct{ name, status, note string }

// Run every check in order and stop at the first that fails. Returns the rows, then the name and role, empty when refused.
func verify(text string, at int, pending map[string]bool, seen map[string]int, allowUnsolicited bool) ([]Row, string, string) {
	var rows []Row
	refused := func(name, bad, ok string) bool {
		if bad != "" {
			rows = append(rows, Row{name, "FAIL", bad})
		} else {
			rows = append(rows, Row{name, "pass", ok})
		}
		return bad != ""
	}
	cond := func(c bool, msg string) string {
		if c {
			return msg
		}
		return ""
	}

	els := parse(text)
	if refused("parse", cond(len(els) == 0 || els[0].name != "Response", "not a response document"), fmt.Sprintf("%d elements", len(els))) {
		return rows, "", ""
	}
	var ids []string
	dup := ""
	for _, e := range els {
		if id, ok := attr(e, "ID"); ok {
			for _, p := range ids {
				if p == id {
					dup = id
				}
			}
			ids = append(ids, id)
		}
	}
	if refused("ids", cond(dup != "", "ID "+dup+" appears twice"), fmt.Sprintf("%d IDs, all different", len(ids))) { // @note A lookup by ID must find exactly one element, or two readers can pick different ones.
		return rows, "", ""
	}
	var asserts []int
	for i, e := range els {
		if e.name == "Assertion" {
			asserts = append(asserts, i)
		}
	}
	shape := ""
	if len(asserts) != 1 {
		shape = fmt.Sprintf("%d assertions", len(asserts))
	} else if els[asserts[0]].depth != 1 {
		shape = "the assertion is not a direct child of the response"
	}
	if refused("shape", shape, "one assertion, depth 1") {
		return rows, "", ""
	}
	a := asserts[0] // @note From here on the app reads this one element and nothing else in the document.
	sig := -1
	for j := a + 1; j < end(els, a) && sig < 0; j++ {
		if els[j].name == "Signature" {
			sig = j
		}
	}
	aid, _ := attr(els[a], "ID")
	ref := ""
	if sig >= 0 {
		ref, _ = attr(els[sig], "Reference")
	}
	if refused("reference", cond(sig < 0 || ref != aid, "the signature does not name this assertion"), "signature inside the assertion names its ID") {
		return rows, "", ""
	}
	wantDigest, _ := attr(els[sig], "Digest")
	value, _ := attr(els[sig], "SignatureValue")
	bad := ""
	if digestOf(canon(els, a)) != wantDigest {
		bad = "the digest does not fit the element"
	} else if subtle.ConstantTimeCompare([]byte(sign("Reference="+ref+";Digest="+wantDigest)), []byte(value)) != 1 { // @note Compare in constant time, like any secret check.
		bad = "the signature value is wrong"
	}
	if refused("signature", bad, "digest fits, signature value fits") {
		return rows, "", ""
	}
	issuer, _ := get(els, a, "Issuer", "Value")
	if refused("issuer", cond(issuer != idp, "issuer is "+issuer), idp) {
		return rows, "", ""
	}
	numAt := func(name, k string) int { s, _ := get(els, a, name, k); n, _ := strconv.Atoi(s); return n }
	nb, na, conf := numAt("Conditions", "NotBefore"), numAt("Conditions", "NotOnOrAfter"), numAt("SubjectConfirmationData", "NotOnOrAfter")
	late := ""
	if nb > at+skew {
		late = "not yet valid"
	} else if at-skew >= na {
		late = "expired"
	} else if at-skew >= conf {
		late = "confirmation expired"
	}
	if refused("time", late, fmt.Sprintf("valid %d to %d, now %d, slack %d s", nb, na, at, skew)) { // @note NotOnOrAfter is the first moment it is no longer good, so a time equal to it fails.
		return rows, "", ""
	}
	aud, _ := get(els, a, "Audience", "Value")
	if refused("audience", cond(aud != sp, "audience is "+aud), sp) {
		return rows, "", ""
	}
	rcp, _ := get(els, a, "SubjectConfirmationData", "Recipient")
	if refused("recipient", cond(rcp != acs, "recipient is "+rcp), acs) {
		return rows, "", ""
	}
	irt, has := get(els, a, "SubjectConfirmationData", "InResponseTo")
	why, ok := "", "request "+irt+" was ours"
	if !has {
		why, ok = cond(!allowUnsolicited, "no InResponseTo: nobody asked for this"), "no InResponseTo, IdP-initiated login allowed"
	} else if !pending[irt] {
		why = "we sent no request " + irt
	}
	if refused("reply", why, ok) { // @note A response must answer a request this browser's session made. Without one, only if IdP-initiated logins are on.
		return rows, "", ""
	}
	_, used := seen[aid]
	if refused("replay", cond(used, aid+" was already used"), aid+" is new") { // @note The ID list is what stops a captured response with no request in it.
		return rows, "", ""
	}
	delete(pending, irt) // @note A request is answered once.
	seen[aid] = na + skew // @note Keep the ID until the assertion could no longer pass the time check, then forget it.
	role := ""
	for j := a + 1; j < end(els, a); j++ {
		if n, _ := attr(els[j], "Name"); els[j].name == "Attribute" && n == "role" {
			role, _ = attr(els[j], "Value")
		}
	}
	name, _ := get(els, a, "Subject", "NameID")
	return rows, name, role
}

func outcome(rows []Row, name, role string) string {
	if name == "" {
		last := rows[len(rows)-1]
		return "refused " + last.name + ": " + last.note
	}
	if role != "" {
		return "accepted " + name + " role=" + role
	}
	return "accepted " + name
}

// @end

// @step attacks
const mallory, mail = "_5c77e0", "mallory@example.com"

func wrapped() string {
	real := strings.Split(issue(Opts{id: mallory, name: mail, role: "viewer"}), "\n") // @note Mallory has a genuine account, so the IdP really signed this assertion for him.
	out := []string{real[0]}
	for _, l := range strings.Split(issue(Opts{id: "_evil01", role: "admin"}), "\n")[1:] { // @note A made-up assertion for alice, with no signature.
		if !strings.Contains(l, "Signature ") {
			out = append(out, l)
		}
	}
	out = append(out, "  Extensions")
	for _, l := range real[1:] {
		out = append(out, "  "+l) // @note The made-up one goes where an app looks. The signed one is hidden one level deeper.
	}
	return strings.Join(out, "\n")
}

func digestOfID(doc, id string) string {
	els := parse(doc)
	for i, e := range els {
		if v, _ := attr(e, "ID"); v == id {
			return digestOf(canon(els, i))
		}
	}
	return ""
}

func run(label, doc string, times int, allow bool) {
	pending, seen := map[string]bool{req: true}, map[string]int{} // @note Each case starts from a fresh app state: one pending request, no used IDs.
	var rows []Row
	var name, role string
	for i := 0; i < times; i++ {
		rows, name, role = verify(doc, arrives, pending, seen, allow)
	}
	fmt.Printf("%-23s: %s\n", label, outcome(rows, name, role))
}

func main() {
	same := "digest changed"
	if digestOfID(wrapped(), mallory) == digestOfID(issue(Opts{id: mallory, name: mail, role: "viewer"}), mallory) {
		same = "digest unchanged"
	}
	fmt.Println("moved into Extensions:", same)
	run("alice, first post", issue(Opts{}), 1, false)
	run("wrapped assertion", wrapped(), 1, false)
	run("duplicate ID", strings.Replace(wrapped(), "ID=_evil01", "ID="+mallory, 1), 1, false)
	run("edited name", strings.Replace(issue(Opts{id: mallory, name: mail, role: "viewer"}), mail, "alice@example.com", 1), 1, false)
	run("another app's audience", issue(Opts{audience: "https://wiki.example.com/saml/metadata"}), 1, false)
	run("another ACS URL", issue(Opts{recipient: "https://staging.example.com/saml/acs"}), 1, false)
	run("captured long ago", issue(Opts{at: now - 600}), 1, false)
	run("posted twice", issue(Opts{}), 2, false)
	run("IdP-initiated, off", issue(Opts{noIrt: true}), 1, false)
	run("IdP-initiated, twice", issue(Opts{noIrt: true}), 2, true)
	run("pushed into alice", issue(Opts{id: mallory, name: mail, role: "viewer", irt: "_c5510e"}), 1, false)
}

// @end
