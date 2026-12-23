// Push approval, and prompt bombing against it: prompts with and without number matching, a limit on prompts, expiry, single use and a report button.
// Time and random bytes are passed in, so every run prints the same lines. Standard library only.

const TTL: i64 = 60; // seconds a prompt can be answered
const GAP: i64 = 30; // the attacker logs in again every 30 seconds
const ALICE_GUESS: i64 = 42; // the number alice makes up when she has to type one
const BYTES: [u8; 12] = [37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76]; // one fixed random byte per prompt

// @step pick
fn pick_number(b: u8) -> Option<i64> {
    if b < 180 { Some(10 + (b % 90) as i64) } else { None } // @note 256 is not a multiple of 90, so bytes from 180 up are thrown away. Every number from 10 to 99 then has the same chance.
}
// @end

// @step server
struct Prompt { number: i64, sent_at: i64, status: &'static str }
struct Login { sent: u32, locked: bool }

fn send_prompt(l: &mut Login, now: i64, byte: u8, limit: u32) -> (&'static str, Option<Prompt>) {
    if l.locked {
        return ("locked", None); // @note After alice reports a prompt, the server stops sending and asks for a password reset.
    }
    if limit > 0 && l.sent >= limit {
        return ("limited", None); // @note The limit counts prompts since the last success. NIST SP 800-63B-4 says a verifier should have one.
    }
    let Some(number) = pick_number(byte) else { return ("need-another-byte", None) };
    l.sent += 1;
    ("sent", Some(Prompt { number, sent_at: now, status: "pending" }))
}

fn respond(l: &mut Login, p: &mut Prompt, action: &str, typed: Option<i64>, now: i64, matching: bool) -> &'static str {
    if p.status != "pending" {
        return "used"; // @note One answer per prompt.
    }
    if now - p.sent_at > TTL {
        p.status = "denied";
        return "expired"; // @note A prompt that sat for a minute is dead.
    }
    if action == "report" {
        p.status = "reported";
        l.locked = true;
        return "reported";
    }
    if action == "deny" {
        p.status = "denied";
        return "denied";
    }
    if matching && typed != Some(p.number) {
        p.status = "denied";
        return "wrong-number"; // @note Without the number on the login screen, a tap proves nothing.
    }
    p.status = "approved";
    l.sent = 0;
    "approved"
}
// @end

// @step demo
fn show(label: &str, value: &str) {
    println!("{:<26} : {}", label, value);
}

fn bombing(matching: bool, limit: u32, tap_on: usize, relay: bool) -> String {
    let mut l = Login { sent: 0, locked: false };
    let mut refused = String::new();
    for n in 1..=BYTES.len() {
        let now = (n as i64 - 1) * GAP;
        let (res, p) = send_prompt(&mut l, now, BYTES[n - 1], limit);
        if res != "sent" {
            return format!("blocked at prompt {}, alice's phone stayed quiet", n);
        }
        if n != tap_on {
            continue; // @note Alice ignores every prompt but one.
        }
        let mut p = p.unwrap();
        let typed = if matching { Some(if relay { p.number } else { ALICE_GUESS }) } else { None }; // @note With a relay page the real number is shown to alice, so she can type it.
        let r = respond(&mut l, &mut p, "approve", typed, now + 5, matching);
        if r == "approved" {
            return format!("signed in at prompt {} after {} s", n, now);
        }
        refused = format!("; prompt {} {}: alice typed {}, the number was {}", n, r, typed.unwrap(), p.number);
    }
    format!("not signed in after {} prompts{}", BYTES.len(), refused)
}

fn main() {
    show("no number matching", &bombing(false, 0, 7, false));
    show("number matching", &bombing(true, 0, 7, false));
    show("limit of 3 prompts", &bombing(false, 3, 7, false));
    show("limit of 8 prompts", &bombing(false, 8, 7, false));
    show("matching, fake page", &bombing(true, 0, 7, true));

    let mut l = Login { sent: 0, locked: false };
    let mut p = send_prompt(&mut l, 0, 37, 0).1.unwrap();
    let n = p.number;
    show("approve after 90 s", respond(&mut l, &mut p, "approve", Some(n), 90, true));
    let mut q = send_prompt(&mut l, 100, 37, 0).1.unwrap();
    let n = q.number;
    show("approve on time", respond(&mut l, &mut q, "approve", Some(n), 110, true));
    show("approve the same again", respond(&mut l, &mut q, "approve", Some(n), 111, true));
    show("byte 200", send_prompt(&mut l, 120, 200, 0).0);
    let mut r = send_prompt(&mut l, 130, 150, 0).1.unwrap();
    show("alice reports it", respond(&mut l, &mut r, "report", None, 135, true));
    show("next prompt", send_prompt(&mut l, 160, 88, 0).0);
}
// @end
