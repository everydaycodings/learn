// A toy store whose license server closes on day 100: which purchases still play on which day. All numbers are made up.
package main

import (
	"fmt"
	"strings"
)

const shutdown = 100

// @step model
// name, kind, last day the device asked the server (-1 never), days one stored license lasts (0 no end)
type purchase struct {
	name, kind string
	last, ttl  int
}

var purchases = []purchase{
	{"stream", "stream", -1, 0},      // @note Streamed: the player asks the server for a license on every play.
	{"offline30", "stored", 95, 30},  // @note An offline copy whose license lasts 30 days and was last renewed on day 95.
	{"offline-open", "stored", 60, 0}, // @note An offline copy whose license has no end date, fetched on day 60.
	{"newphone", "stored", -1, 0},    // @note A new phone that never got a license: it first opens the film on day 110.
	{"free", "free", -1, 0},          // @note A file with no DRM at all.
}

// @end

// @step end
func firstDarkDay(kind string, shutdown, last, ttl int) int {
	if kind == "free" {
		return -1 // @note Nothing to ask a server for: it never stops.
	}
	if kind == "stream" || last < 0 {
		return shutdown // @note Either every play needs the server, or the device never got a license: both end the day the server closes.
	}
	if ttl == 0 {
		return -1 // @note A stored license with no end plays for as long as the device keeps it.
	}
	return max(shutdown, last+ttl) // @note A stored license plays until its own end. If that came before the shutdown, the player could renew it until the server closed, so the shutdown date wins.
}

// @end

// @step plays
func playsOn(day, shutdown, end int) bool {
	if day < shutdown {
		return true // @note While the server answers, every purchase plays: a missing or old license is simply fetched again.
	}
	return end == -1 || day < end // @note After it closes, only what already sits on the device plays, and only until its end day.
}

// @end

// @step table
func main() {
	fmt.Println("store closes its license server on day", shutdown)
	for _, p := range purchases {
		end := firstDarkDay(p.kind, shutdown, p.last, p.ttl)
		var days []string
		for _, d := range []int{99, 100, 124, 125, 130} { // @note One column for each day we ask about.
			yn := "no"
			if playsOn(d, shutdown, end) {
				yn = "yes"
			}
			days = append(days, fmt.Sprintf("%d:%s", d, yn))
		}
		stop := "never"
		if end != -1 {
			stop = fmt.Sprint(end)
		}
		fmt.Printf("%-13s: stops on day %s; %s\n", p.name, stop, strings.Join(days, " "))
	}
}

// @end
