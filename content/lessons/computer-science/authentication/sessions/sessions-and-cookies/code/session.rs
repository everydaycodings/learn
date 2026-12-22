// A session store with idle and absolute timeouts, a new id at login and rotation, and the Set-Cookie header. Standard library only.
// Time is a number of seconds passed in, so the output is the same on every run.
use std::collections::HashMap;
use std::fs::File;
use std::io::Read;

const IDLE: i64 = 1800; // 30 minutes without use
const ABSOLUTE: i64 = 28800; // 8 hours since login

// @step id
fn real_id() -> String {
    let mut b = [0u8; 16];
    File::open("/dev/urandom").unwrap().read_exact(&mut b).unwrap(); // @note 16 bytes from the operating system's secure generator: 128 bits. Rust's standard library has no random generator, so this reads the system one on Linux. The getrandom crate does it on every system.
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn pretend_id(n: i64) -> String {
    (0..16).map(|j| format!("{:02x}", (n * 37 + j * 11 + 5) % 256)).collect() // @note Only for this demo: a counter turned into 32 hex characters, so every run prints the same ids.
}

fn well_formed(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)) // @note Anything that is not exactly 32 lowercase hex characters is refused before the store is even asked: empty, short, long, or a name like constructor.
}
// @end

struct Row {
    user: String, // "" means nobody has logged in yet
    created: i64,
    seen: i64,
}

struct Store {
    rows: HashMap<String, Row>,
    n: i64,
}

impl Store {
    fn new_id(&mut self) -> String {
        self.n += 1;
        pretend_id(self.n)
    }

    // @step create
    fn create(&mut self, user: &str, now: i64) -> String {
        let id = self.new_id();
        self.rows.insert(id.clone(), Row { user: user.to_string(), created: now, seen: now }); // @note The server keeps the facts. The browser only holds the id.
        id
    }
    // @end

    // @step lookup
    fn lookup(&mut self, id: &str, now: i64) -> Option<String> {
        if !well_formed(id) {
            return None; // @note A bad shape never reaches the map.
        }
        let row = self.rows.get_mut(id)?; // @note Unknown id: nobody. Includes ids that were destroyed.
        if now - row.seen >= IDLE || now - row.created >= ABSOLUTE { // @note Two clocks. Idle restarts at every use. Absolute never restarts. Reaching either limit ends the session.
            self.rows.remove(id); // @note Remove the row, so an expired id cannot come back.
            return None;
        }
        row.seen = now; // @note A use restarts the idle clock, and only that one.
        Some(row.user.clone())
    }
    // @end

    // @step rotate
    fn rotate(&mut self, id: &str, now: i64) -> Option<String> {
        let user = self.lookup(id, now)?; // @note Only a live session can be rotated.
        let old = self.rows.remove(id).unwrap(); // @note The old id stops working at once.
        let fresh = self.new_id();
        self.rows.insert(fresh.clone(), Row { user, created: old.created, seen: now }); // @note created is copied, not reset. Otherwise rotating every few minutes would make the absolute limit never arrive.
        Some(fresh)
    }
    // @end

    // @step login
    fn login(&mut self, old_id: &str, user: &str, now: i64) -> String {
        self.destroy(old_id); // @note Whatever id the browser sent is thrown away, even if it looks fine. This is what stops session fixation.
        self.create(user, now) // @note A brand new id and a fresh absolute clock: logging in is a new start.
    }
    // @end

    // @step destroy
    fn destroy(&mut self, id: &str) {
        self.rows.remove(id); // @note Logout removes the row on the server. Clearing the cookie in the browser alone would leave the id working for anyone who copied it.
    }

    fn destroy_all(&mut self, user: &str) -> usize { // @note Log out everywhere: remove every row of one user, for example after a password change.
        let before = self.rows.len();
        self.rows.retain(|_, r| r.user != user);
        before - self.rows.len()
    }
    // @end
}

fn all_of(s: &str, extra: &str) -> bool {
    s.chars().all(|c| c.is_ascii_alphanumeric() || extra.contains(c))
}

// @step cookie
fn set_cookie(name: &str, value: &str, max_age: i64, path: &str, domain: &str, secure: bool, http_only: bool, same_site: &str) -> Result<String, String> {
    if name.is_empty() || !all_of(name, "_-") {
        return Err("bad cookie name".into());
    }
    if !all_of(value, "._~+/=-") {
        return Err("bad cookie value".into()); // @note No semicolon, space, quote or line break in a value: that is how a header gets cut in two.
    }
    if name.starts_with("__Host-") && !(secure && path == "/" && domain.is_empty()) {
        return Err("__Host- needs Secure, Path=/ and no Domain".into()); // @note The three rules browsers check for this prefix. The server keeps to them, so a mistake shows up in testing and not as a cookie that silently vanishes.
    }
    if same_site == "None" && !secure {
        return Err("SameSite=None needs Secure".into()); // @note Browsers ignore a SameSite=None cookie that is not Secure.
    }
    let mut h = format!("{}={}; Max-Age={}", name, value, max_age);
    if !domain.is_empty() {
        h += &format!("; Domain={}", domain);
    }
    if !path.is_empty() {
        h += &format!("; Path={}", path);
    }
    if secure {
        h += "; Secure";
    }
    if http_only {
        h += "; HttpOnly"; // @note Scripts cannot read this cookie.
    }
    if !same_site.is_empty() {
        h += &format!("; SameSite={}", same_site);
    }
    Ok(h)
}
// @end

fn show(u: Option<String>) -> String {
    match u {
        None => "none".to_string(),
        Some(u) if u.is_empty() => "anonymous".to_string(),
        Some(u) => u,
    }
}

fn main() {
    let mut st = Store { rows: HashMap::new(), n: 0 };
    println!("real id from the secure generator: {} hex characters", real_id().len());
    let id = st.create("alice", 0);
    println!("alice logs in at t=0, id {}", id);
    println!("Set-Cookie: {}", set_cookie("__Host-sid", &id, ABSOLUTE, "/", "", true, true, "Lax").unwrap());
    for t in [600, 2000, 3800, 3900] {
        println!("lookup t={:<5} : {}", t, show(st.lookup(&id, t)));
    }
    let anon = st.create("", 5000);
    println!("before login      : {}", show(st.lookup(&anon, 5001)));
    let logged = st.login(&anon, "alice", 5100);
    let (a, b) = (show(st.lookup(&anon, 5101)), show(st.lookup(&logged, 5101)));
    println!("after login       : new id {}, old id {}, new id {}", logged != anon, a, b);
    let rot = st.rotate(&logged, 5200).unwrap();
    let (a, b) = (show(st.lookup(&logged, 5201)), show(st.lookup(&rot, 5201)));
    println!("after rotate      : old id {}, new id {}", a, b);
    let busy = st.create("alice", 6000);
    let mut t = 7200;
    while t <= 6000 + 27600 {
        st.lookup(&busy, t);
        t += 1200;
    }
    println!("used every 1200 s : at t=34900 {}", show(st.lookup(&busy, 34900)));
    println!("attacks on lookup");
    let zeros = "0".repeat(32);
    for (name, bad) in [("empty id", ""), ("unknown id", zeros.as_str()), ("constructor", "constructor"), ("short id", &rot[..8])] {
        println!("  {:<12}: {}", name, show(st.lookup(bad, 5300)));
    }
    st.destroy(&rot);
    println!("after logout      : {}", show(st.lookup(&rot, 5400)));
    println!("Set-Cookie: {}", set_cookie("__Host-sid", "", 0, "/", "", true, true, "Lax").unwrap());
    st.create("alice", 0);
    st.create("bob", 0);
    st.create("alice", 0);
    let removed = st.destroy_all("alice");
    println!("log out everywhere: {} removed, {} left", removed, st.rows.len());
    println!("cookie checks");
    let tries = [
        ("Domain on __Host-", "__Host-sid", id.as_str(), "example.com", true, "Lax"),
        ("None without Secure", "sid", id.as_str(), "", false, "None"),
        ("semicolon in value", "sid", "a;b", "", true, "Lax"),
    ];
    for (label, name, value, domain, secure, same_site) in tries {
        match set_cookie(name, value, 60, "/", domain, secure, true, same_site) {
            Ok(_) => println!("  {:<19}: accepted", label),
            Err(e) => println!("  {:<19}: refused ({})", label, e),
        }
    }
}
