package main

import (
	"crypto/sha1"
	"fmt"
	"strconv"
	"strings"
)

// The sample replies: made up for this lesson, except that the hash of "password" is real. No network is used.
var replies = map[string][]string{
	"5BAA6": {
		"075B2ADBE5876BD30689A245D5279EF4200:269",
		"1296C967D993C36654644B3C11D89D855A3:346",
		"1E4C9B93F3F0682250B6CF8331B7EE68FD8:9800000",
		"302F4D97B83682169D02C574D212D0D0AB3:170",
		"37D0DF52384A679C93E3D01E8A83A202D76:236",
		"5C2B0D3F1A9E47B8826D0F13A5E7C940B21:0",
		"A8C7011220CC902D9FFC5B6FDD8904088B0:51",
		"E8F5CB3F02BDF672D1686C692F47C1D4F48:163",
		"F61166034634547BAD770328C44B56D4F16:373",
		"FA09C3D8E1B5724F60A8D93E27C1B05E4D6:0",
	},
	"D8EEF": {
		"147C2AB7E84CAE79E55F640EBF03967CAEF:267",
		"14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157",
		"6A1CF7FC98B6A3ACD88752500E445782DEE:101",
		"6A3AA2D3DEFFE57EC8D31FAF7EB4146A840:327",
		"DAAFBF599660D547AAF18A1E63878F3F310:153",
		"EC768E494BB6658507312503C8D21E46914:80",
		"FFED2FDCB289F5C47C23897FC4F3A2DAA88:305",
	},
}

func fetchRange(prefix string) string { return strings.Join(replies[prefix], "\r\n") }

type row struct {
	suffix string
	count  int
}

// @step hash
func sha1Hex(password string) string {
	return strings.ToUpper(fmt.Sprintf("%x", sha1.Sum([]byte(password)))) // @note SHA-1 of the UTF-8 bytes, in upper-case hex: 40 characters. The service uses this form.
}

// @end

// @step split
func splitHash(h string) (string, string) {
	return h[:5], h[5:] // @note The prefix goes to the service. The 35-character suffix never leaves this machine.
}

// @end

func isDigits(s string, max int) bool {
	if len(s) == 0 || len(s) > max {
		return false
	}
	for _, c := range s {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}

func isHex(s string) bool {
	for _, c := range s {
		if !strings.ContainsRune("0123456789abcdefABCDEF", c) {
			return false
		}
	}
	return true
}

// @step parse
func parseRange(body string) []row {
	var rows []row
	seen := map[string]bool{}
	for _, raw := range strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n") {
		suffix, count, _ := strings.Cut(strings.TrimSpace(raw), ":")
		if len(suffix) != 35 || !isHex(suffix) {
			continue // @note Blank lines and junk are skipped, not trusted.
		}
		if !isDigits(count, 15) {
			continue
		}
		suffix = strings.ToUpper(suffix)
		if !seen[suffix] {
			seen[suffix] = true
			n, _ := strconv.Atoi(count)
			rows = append(rows, row{suffix, n})
		}
	}
	return rows
}

// @end

// @step find
func countIn(rows []row, suffix string) int {
	for _, r := range rows {
		if r.suffix == strings.ToUpper(suffix) {
			return r.count // @note A padding row has count 0, so it can never look like a match.
		}
	}
	return 0
}

// @end

// @step check
func check(password string) (string, string, []row, int) {
	prefix, suffix := splitHash(sha1Hex(password))
	rows := parseRange(fetchRange(prefix))
	return prefix, suffix, rows, countIn(rows, suffix)
}

// @end

func main() {
	for _, pw := range []string{"password", "violet-teapot-marsh-47"} {
		prefix, suffix, rows, n := check(pw)
		pad := 0
		for _, r := range rows {
			if r.count == 0 {
				pad++
			}
		}
		verdict := "not breached"
		if n > 0 {
			verdict = "breached"
		}
		fmt.Println(pw)
		fmt.Printf("  sha-1   %s\n", sha1Hex(pw))
		fmt.Printf("  prefix  %s (sent)\n", prefix)
		fmt.Printf("  suffix  %s (kept)\n", suffix)
		fmt.Printf("  reply   %d lines, %d padding\n", len(rows), pad)
		fmt.Printf("  found   %d times: %s\n", n, verdict)
	}
	fmt.Println("edge cases")
	d := replies["D8EEF"]
	fmt.Printf("  empty reply            : %d\n", countIn(parseRange(""), "1E4C9B93F3F0682250B6CF8331B7EE68FD8"))
	fmt.Printf("  lower-case suffix      : %d\n", countIn(parseRange(fetchRange("5BAA6")), "1e4c9b93f3f0682250b6cf8331b7ee68fd8"))
	fmt.Printf("  junk and blank lines   : %d usable row\n", len(parseRange("\noops\nAB:3\n"+d[0]+":x\n"+d[1])))
	fmt.Printf("  padding row asked for  : %d\n", countIn(parseRange(fetchRange("5BAA6")), "5C2B0D3F1A9E47B8826D0F13A5E7C940B21"))
	fmt.Printf("  repeated suffix        : %d\n", countIn(parseRange(d[0]+"\n"+d[0][:35]+":999"), "147C2AB7E84CAE79E55F640EBF03967CAEF"))
	e, _ := splitHash(sha1Hex(""))
	fmt.Printf("  empty password         : %s\n", e)
}
