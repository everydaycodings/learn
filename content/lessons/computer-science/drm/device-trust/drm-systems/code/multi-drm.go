// Decide which devices can play each packaging plan, and what each plan costs in stored video.
package main

import (
	"fmt"
	"slices"
	"strings"
)

type supported map[string][]string

var systemNames = map[string]string{"widevine": "Widevine", "playready": "PlayReady", "fairplay": "FairPlay"}

var devices = []struct {
	name string
	has  supported
}{
	{"Alice's Android phone, Chrome", supported{"widevine": {"cenc", "cbcs"}}},
	{"Alice's iPhone, Safari", supported{"fairplay": {"cbcs"}}},
	{"Alice's laptop, Edge", supported{"widevine": {"cenc", "cbcs"}}},
	{"Bob's older TV, PlayReady 3", supported{"playready": {"cenc"}}},
}

type plan struct {
	name             string
	schemes, systems []string
}

var plans = []plan{
	{"cbcs, Widevine and PlayReady", []string{"cbcs"}, []string{"widevine", "playready"}},
	{"cbcs, all three systems", []string{"cbcs"}, []string{"widevine", "playready", "fairplay"}},
	{"cenc, all three systems", []string{"cenc"}, []string{"widevine", "playready", "fairplay"}},
	{"cbcs and cenc, all three systems", []string{"cbcs", "cenc"}, []string{"widevine", "playready", "fairplay"}},
}

const setBytes = (400000 + 800000 + 2800000 + 5000000 + 128000) * 6 // bits per second of every rung and the audio, times 6: 48 seconds, divided by 8 bits in a byte

// @step plays
func plays(has supported, schemes, systems []string) (bool, string) {
	var usable []string
	for _, s := range systems { // @note The plan's key lines the device can read at all. A system the device lacks is skipped, as a player skips a ContentProtection entry it does not know.
		if _, ok := has[s]; ok {
			usable = append(usable, s)
		}
	}
	if len(usable) == 0 {
		var names []string
		for _, s := range systems {
			names = append(names, systemNames[s])
		}
		return false, "the plan signals " + strings.Join(names, ", ") + "; this device has none of them"
	}
	for _, s := range usable {
		for _, scheme := range schemes {
			if slices.Contains(has[s], scheme) { // @note Having the system is not enough: the device must also decrypt the scheme the segments use.
				return true, systemNames[s] + " with " + scheme
			}
		}
	}
	var mine []string
	for _, s := range usable {
		mine = append(mine, systemNames[s]+" only "+strings.Join(has[s], " and "))
	}
	return false, "has " + strings.Join(mine, ", ") + ", the plan encrypts with " + strings.Join(schemes, " and ")
}

// @end

// @step plan
func checkPlan(schemes, systems []string) (string, error) {
	if len(schemes) == 0 || len(systems) == 0 {
		return "", fmt.Errorf("a plan needs at least one scheme and one system")
	}
	for _, s := range systems {
		if _, ok := systemNames[s]; !ok {
			return "", fmt.Errorf("unknown system %s", s)
		}
	}
	for _, scheme := range schemes {
		if scheme != "cenc" && scheme != "cbcs" {
			return "", fmt.Errorf("unknown scheme %s", scheme)
		}
	}
	if slices.Contains(systems, "fairplay") && len(schemes) == 1 && schemes[0] == "cenc" { // @note FairPlay for fragmented MP4 is cbcs only, so a cenc-only plan leaves every Apple device out. This is a warning, not an error.
		return "FairPlay is cbcs only: Apple devices will not play this", nil
	}
	return "", nil
}

func megabytes(sets int) string {
	tenths := (setBytes*sets + 50000) / 100000 // @note Each scheme is a separate full copy of every segment, so two schemes store twice as much.
	return fmt.Sprintf("%d.%d", tenths/10, tenths%10)
}

// @end

// @step show
func main() {
	for _, p := range plans {
		plural := ""
		if len(p.schemes) > 1 {
			plural = "s"
		}
		fmt.Printf("plan %s: %d set%s, %s MB, %d systems\n", p.name, len(p.schemes), plural, megabytes(len(p.schemes)), len(p.systems))
		if warning, _ := checkPlan(p.schemes, p.systems); warning != "" {
			fmt.Println("  warning:", warning)
		}
		for _, d := range devices {
			ok, why := plays(d.has, p.schemes, p.systems)
			verdict := "fails"
			if ok {
				verdict = "plays"
			}
			fmt.Printf("  %s: %s (%s)\n", d.name, verdict, why)
		}
	}
	for _, p := range []plan{{"no systems", []string{"cbcs"}, nil}, {"unknown system", []string{"cbcs"}, []string{"marlin"}}, {"unknown scheme", []string{"cbc1"}, []string{"widevine"}}} {
		if _, err := checkPlan(p.schemes, p.systems); err != nil {
			fmt.Printf("%s: refused: %s\n", p.name, err)
		}
	}
}

// @end
