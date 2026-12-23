// A toy store whose license server closes on day 100: which purchases still play on which day. All numbers are made up.
const SHUTDOWN: i32 = 100;

// @step model
// name, kind, last day the device asked the server (-1 never), days one stored license lasts (0 no end)
const PURCHASES: [(&str, &str, i32, i32); 5] = [
    ("stream", "stream", -1, 0),     // @note Streamed: the player asks the server for a license on every play.
    ("offline30", "stored", 95, 30), // @note An offline copy whose license lasts 30 days and was last renewed on day 95.
    ("offline-open", "stored", 60, 0), // @note An offline copy whose license has no end date, fetched on day 60.
    ("newphone", "stored", -1, 0),   // @note A new phone that never got a license: it first opens the film on day 110.
    ("free", "free", -1, 0),         // @note A file with no DRM at all.
];
// @end

// @step end
fn first_dark_day(kind: &str, shutdown: i32, last: i32, ttl: i32) -> i32 {
    if kind == "free" {
        return -1; // @note Nothing to ask a server for: it never stops.
    }
    if kind == "stream" || last < 0 {
        return shutdown; // @note Either every play needs the server, or the device never got a license: both end the day the server closes.
    }
    if ttl == 0 {
        return -1; // @note A stored license with no end plays for as long as the device keeps it.
    }
    shutdown.max(last + ttl) // @note A stored license plays until its own end. If that came before the shutdown, the player could renew it until the server closed, so the shutdown date wins.
}
// @end

// @step plays
fn plays_on(day: i32, shutdown: i32, end: i32) -> bool {
    if day < shutdown {
        return true; // @note While the server answers, every purchase plays: a missing or old license is simply fetched again.
    }
    end == -1 || day < end // @note After it closes, only what already sits on the device plays, and only until its end day.
}
// @end

// @step table
fn main() {
    println!("store closes its license server on day {}", SHUTDOWN);
    for (name, kind, last, ttl) in PURCHASES {
        let end = first_dark_day(kind, SHUTDOWN, last, ttl);
        let days: Vec<String> = [99, 100, 124, 125, 130] // @note One column for each day we ask about.
            .iter()
            .map(|&d| format!("{}:{}", d, if plays_on(d, SHUTDOWN, end) { "yes" } else { "no" }))
            .collect();
        let stop = if end == -1 { "never".to_string() } else { end.to_string() };
        println!("{:<13}: stops on day {}; {}", name, stop, days.join(" "));
    }
}
// @end
