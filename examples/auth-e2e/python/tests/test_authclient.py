from app.authclient import alice_journey
from authbuild_rig import code_for, make_rig, rig  # noqa: F401


def test_alices_whole_journey_works_end_to_end(rig):
    log = alice_journey(rig.browser(), rig.outbox, code_for)
    assert log == [
        "sign up: 202", "sign in before verifying: 403", "verify email: 200", "sign in: 200", "who am I: 200",
        "start two-factor: 200", "confirm two-factor: 200", "sign out: 200", "after sign out: 401",
        "sign in again: 200", "asked for a code: True", "second factor: 200", "protected route: 201",
        "forgot password: 200", "reset password: 200", "old session is gone: 401", "sign in with new password: 200",
    ]
    assert [m["kind"] for m in rig.outbox] == ["verify", "reset"]
    events = [(e, ) for (e,) in rig.db().execute("SELECT event FROM audit_events")]
    assert ("sign_in_unverified",) in events and ("password_reset",) in events
