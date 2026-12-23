// Decide which devices can play each packaging plan, and what each plan costs in stored video.
use std::collections::HashMap;

const SET_BYTES: u64 = (400000 + 800000 + 2800000 + 5000000 + 128000) * 6; // bits per second of every rung and the audio, times 6: 48 seconds, divided by 8 bits in a byte

fn system_name(s: &str) -> Option<&'static str> {
    match s { "widevine" => Some("Widevine"), "playready" => Some("PlayReady"), "fairplay" => Some("FairPlay"), _ => None }
}

// @step plays
fn plays(has: &HashMap<&str, Vec<&str>>, schemes: &[&str], systems: &[&str]) -> (bool, String) {
    let usable: Vec<&str> = systems.iter().copied().filter(|s| has.contains_key(s)).collect(); // @note The plan's key lines the device can read at all. A system the device lacks is skipped, as a player skips a ContentProtection entry it does not know.
    if usable.is_empty() {
        let names: Vec<&str> = systems.iter().map(|s| system_name(s).unwrap()).collect();
        return (false, format!("the plan signals {}; this device has none of them", names.join(", ")));
    }
    for s in &usable {
        for scheme in schemes {
            if has[s].contains(scheme) { // @note Having the system is not enough: the device must also decrypt the scheme the segments use.
                return (true, format!("{} with {}", system_name(s).unwrap(), scheme));
            }
        }
    }
    let mine: Vec<String> = usable.iter().map(|s| format!("{} only {}", system_name(s).unwrap(), has[s].join(" and "))).collect();
    (false, format!("has {}, the plan encrypts with {}", mine.join(", "), schemes.join(" and ")))
}
// @end

// @step plan
fn check_plan(schemes: &[&str], systems: &[&str]) -> Result<Option<&'static str>, String> {
    if schemes.is_empty() || systems.is_empty() { return Err("a plan needs at least one scheme and one system".into()); }
    for s in systems { if system_name(s).is_none() { return Err(format!("unknown system {}", s)); } }
    for scheme in schemes { if *scheme != "cenc" && *scheme != "cbcs" { return Err(format!("unknown scheme {}", scheme)); } }
    if systems.contains(&"fairplay") && schemes == ["cenc"] { // @note FairPlay for fragmented MP4 is cbcs only, so a cenc-only plan leaves every Apple device out. This is a warning, not an error.
        return Ok(Some("FairPlay is cbcs only: Apple devices will not play this"));
    }
    Ok(None)
}

fn megabytes(sets: u64) -> String {
    let tenths = (SET_BYTES * sets + 50000) / 100000; // @note Each scheme is a separate full copy of every segment, so two schemes store twice as much.
    format!("{}.{}", tenths / 10, tenths % 10)
}
// @end

// @step show
fn main() {
    let devices: Vec<(&str, HashMap<&str, Vec<&str>>)> = vec![
        ("Alice's Android phone, Chrome", HashMap::from([("widevine", vec!["cenc", "cbcs"])])),
        ("Alice's iPhone, Safari", HashMap::from([("fairplay", vec!["cbcs"])])),
        ("Alice's laptop, Edge", HashMap::from([("widevine", vec!["cenc", "cbcs"])])),
        ("Bob's older TV, PlayReady 3", HashMap::from([("playready", vec!["cenc"])])),
    ];
    let all = ["widevine", "playready", "fairplay"];
    let plans: Vec<(&str, Vec<&str>, Vec<&str>)> = vec![
        ("cbcs, Widevine and PlayReady", vec!["cbcs"], vec!["widevine", "playready"]),
        ("cbcs, all three systems", vec!["cbcs"], all.to_vec()),
        ("cenc, all three systems", vec!["cenc"], all.to_vec()),
        ("cbcs and cenc, all three systems", vec!["cbcs", "cenc"], all.to_vec()),
    ];
    for (name, schemes, systems) in &plans {
        let plural = if schemes.len() > 1 { "s" } else { "" };
        println!("plan {}: {} set{}, {} MB, {} systems", name, schemes.len(), plural, megabytes(schemes.len() as u64), systems.len());
        if let Ok(Some(warning)) = check_plan(schemes, systems) { println!("  warning: {}", warning); }
        for (device, has) in &devices {
            let (ok, why) = plays(has, schemes, systems);
            println!("  {}: {} ({})", device, if ok { "plays" } else { "fails" }, why);
        }
    }
    for (name, schemes, systems) in [("no systems", vec!["cbcs"], vec![]), ("unknown system", vec!["cbcs"], vec!["marlin"]), ("unknown scheme", vec!["cbc1"], vec!["widevine"])] {
        if let Err(e) = check_plan(&schemes, &systems) { println!("{}: refused: {}", name, e); }
    }
}
// @end
