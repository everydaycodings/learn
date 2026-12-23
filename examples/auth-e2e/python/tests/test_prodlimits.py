from fastapi.testclient import TestClient

from authbuild_rig import BASE, ME, PW, make_rig, rig  # noqa: F401
from app.prodlimits import BehindProxy, CAP, Throttle, account_throttle, client_ip, delay_for

PROXY = ["10.0.0.0/8"]


def test_client_ip_counts_the_header_only_from_a_proxy_we_run_and_reads_it_from_the_right():
    assert client_ip("203.0.113.7", "10.0.0.5", PROXY) == "203.0.113.7"  # one proxy, the address it saw
    assert client_ip("9.9.9.9, 203.0.113.7", "10.0.0.5", PROXY) == "203.0.113.7"  # the left end is the client's own writing
    assert client_ip("203.0.113.7, 10.0.0.9", "10.0.0.5", PROXY) == "203.0.113.7"  # two of our proxies in a row
    assert client_ip("9.9.9.9", "203.0.113.99", PROXY) == "203.0.113.99"  # a direct connection: the header is ignored
    assert client_ip(None, "10.0.0.5", PROXY) == "10.0.0.5"
    assert client_ip("not-an-ip", "10.0.0.5", PROXY) == "10.0.0.5"  # junk is not guessed at
    assert client_ip("9.9.9.9, junk, 203.0.113.7", "10.0.0.5", PROXY) == "203.0.113.7"
    assert client_ip("203.0.113.7, junk", "10.0.0.5", PROXY) == "10.0.0.5"
    assert client_ip("10.1.1.1", "10.0.0.5", PROXY) == "10.1.1.1"  # every hop is ours: an internal caller
    assert client_ip("203.0.113.7", "::ffff:10.0.0.5", PROXY) == "203.0.113.7"  # IPv4 inside an IPv6 socket
    assert client_ip("2001:db8::7", "10.0.0.5", PROXY) == "2001:db8::7"  # an IPv6 client
    assert client_ip("203.0.113.7", "10.0.0.5", ["10.0.0.5/32"]) == "203.0.113.7"
    assert client_ip("203.0.113.7", "11.0.0.5", PROXY) == "11.0.0.5"  # outside the range
    assert client_ip("203.0.113.7", "testclient", PROXY) == "testclient"  # not an address at all


def test_throttle_five_free_failures_then_1_2_4_seconds_at_most_fifteen_minutes_and_never_a_lock():
    assert [delay_for(n) for n in (0, 4, 5, 6, 7, 8, 14, 15, 40)] == [0, 0, 1, 2, 4, 8, 512, 900, 900]
    assert CAP == 900
    t, now = Throttle(), 1000
    for _ in range(5):
        assert t.check("1.1.1.1", "alice", now)["allowed"]
        t.fail("1.1.1.1", "alice", now)
    assert t.check("1.1.1.1", "alice", now) == {"allowed": False, "retry_after": 1, "challenge": False}
    assert t.check("1.1.1.1", "alice", now + 1)["allowed"]  # the delay passes by itself
    t.fail("1.1.1.1", "alice", now + 1)
    assert t.check("1.1.1.1", "alice", now + 2)["retry_after"] == 1  # the next delay is 2 seconds, 1 of them used
    assert t.check("2.2.2.2", "alice", now)["allowed"]  # the same account from another address
    assert t.check("1.1.1.1", "bob", now)["allowed"]  # another account from the same address
    t.ok("1.1.1.1", "alice")
    assert t.check("1.1.1.1", "alice", now + 2)["allowed"]  # a correct sign-in clears the count


def test_twenty_failures_from_one_address_slow_the_address_and_many_addresses_on_one_account_raise_a_flag_not_a_lock():
    t = Throttle()
    for i in range(20):
        t.fail("1.1.1.1", f"user{i}", 100 + i)
    assert t.check("1.1.1.1", "someone-new", 120) == {"allowed": False, "retry_after": 580, "challenge": False}
    assert t.check("1.1.1.1", "someone-new", 701)["allowed"]
    u = Throttle()
    for i in range(20):
        u.fail(f"198.51.100.{i}", "alice", 100 + i)
    d = u.check("203.0.113.50", "alice", 200)
    assert d["allowed"] and d["challenge"]  # not locked out, but asked for more than a password


def attempt(client, forwarded, password="wrong"):
    return client.post("/auth/sign-in", json={"email": ME, "password": password}, headers={"x-forwarded-for": forwarded})


def edge_client(app, peer):
    return TestClient(BehindProxy(app, PROXY), base_url=BASE, follow_redirects=False, client=(peer, 50000), headers={"origin": BASE})


def test_real_app_with_the_default_header_reading_a_forged_address_buys_unlimited_guesses(rig):
    rig.alice()
    c = TestClient(rig.app, base_url=BASE, follow_redirects=False, headers={"origin": BASE})
    # the rate limit is 10 a minute per address, and the attacker writes a new address every time
    assert {attempt(c, f"198.51.100.{i}").status_code for i in range(14)} == {401}
    last = [attempt(c, "203.0.113.200").status_code for _ in range(14)][-1]  # control: one address
    assert last == 429


def test_real_app_behind_our_proxy_rule_forging_the_left_end_changes_nothing_and_alice_is_never_locked_out(rig):
    now = [1000.0]
    throttle = Throttle()
    account_throttle(rig.app, throttle, lambda: now[0])  # middleware is added before the app starts
    rig.alice()
    c = edge_client(rig.app, "10.0.0.5")
    results = [attempt(c, f"198.51.100.{i}, 203.0.113.7") for i in range(7)]  # a new left end each time
    assert [r.status_code for r in results] == [401, 401, 401, 401, 401, 429, 429]
    assert results[-1].headers["retry-after"] == "1"
    assert "Try again in 1 seconds" in results[-1].json()["error"]
    assert attempt(c, "1.2.3.4, 203.0.113.7", PW).status_code == 429  # slowed even with the right password
    assert attempt(c, "198.51.100.77", PW).status_code == 200  # Alice, from her own address, at once
    now[0] += 1
    assert attempt(c, "203.0.113.7").status_code == 401
    assert attempt(c, "203.0.113.7").status_code == 429
    assert throttle.check("203.0.113.7", ME, now[0])["retry_after"] == 2  # the delay doubled


def test_real_app_a_direct_connection_cannot_pick_its_address_by_writing_a_header(rig):
    account_throttle(rig.app, Throttle(), lambda: 1000.0)
    rig.alice()
    c = edge_client(rig.app, "203.0.113.99")  # not a proxy
    assert [attempt(c, f"198.51.100.{i}").status_code for i in range(6)] == [401, 401, 401, 401, 401, 429]
