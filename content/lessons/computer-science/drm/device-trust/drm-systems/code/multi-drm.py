# Decide which devices can play each packaging plan, and what each plan costs in stored video.
SYSTEMS = {"widevine": "Widevine", "playready": "PlayReady", "fairplay": "FairPlay"}
DEVICES = [
    ("Alice's Android phone, Chrome", {"widevine": ["cenc", "cbcs"]}),
    ("Alice's iPhone, Safari", {"fairplay": ["cbcs"]}),
    ("Alice's laptop, Edge", {"widevine": ["cenc", "cbcs"]}),
    ("Bob's older TV, PlayReady 3", {"playready": ["cenc"]}),
]
PLANS = [
    ("cbcs, Widevine and PlayReady", ["cbcs"], ["widevine", "playready"]),
    ("cbcs, all three systems", ["cbcs"], ["widevine", "playready", "fairplay"]),
    ("cenc, all three systems", ["cenc"], ["widevine", "playready", "fairplay"]),
    ("cbcs and cenc, all three systems", ["cbcs", "cenc"], ["widevine", "playready", "fairplay"]),
]
SET_BYTES = (400000 + 800000 + 2800000 + 5000000 + 128000) * 6  # bits per second of every rung and the audio, times 6: 48 seconds, divided by 8 bits in a byte


# @step plays
def plays(supported, schemes, systems):
    has = [s for s in systems if s in supported]  # @note The plan's key lines the device can read at all. A system the device lacks is skipped, as a player skips a ContentProtection entry it does not know.
    if not has:
        return False, "the plan signals " + ", ".join(SYSTEMS[s] for s in systems) + "; this device has none of them"
    for s in has:
        for scheme in schemes:
            if scheme in supported[s]:  # @note Having the system is not enough: the device must also decrypt the scheme the segments use.
                return True, f"{SYSTEMS[s]} with {scheme}"
    mine = ", ".join(f"{SYSTEMS[s]} only {' and '.join(supported[s])}" for s in has)
    return False, f"has {mine}, the plan encrypts with {' and '.join(schemes)}"
# @end


# @step plan
def check_plan(schemes, systems):
    if not schemes or not systems:
        raise ValueError("a plan needs at least one scheme and one system")
    for s in systems:
        if s not in SYSTEMS:
            raise ValueError(f"unknown system {s}")
    for scheme in schemes:
        if scheme not in ("cenc", "cbcs"):
            raise ValueError(f"unknown scheme {scheme}")
    if "fairplay" in systems and schemes == ["cenc"]:  # @note FairPlay for fragmented MP4 is cbcs only, so a cenc-only plan leaves every Apple device out. This is a warning, not an error.
        return "FairPlay is cbcs only: Apple devices will not play this"
    return None


def megabytes(sets):
    tenths = (SET_BYTES * sets + 50000) // 100000  # @note Each scheme is a separate full copy of every segment, so two schemes store twice as much.
    return f"{tenths // 10}.{tenths % 10}"
# @end


# @step show
for name, schemes, systems in PLANS:
    print(f"plan {name}: {len(schemes)} set{'s' if len(schemes) > 1 else ''}, {megabytes(len(schemes))} MB, {len(systems)} systems")
    warning = check_plan(schemes, systems)
    if warning:
        print("  warning:", warning)
    for device, supported in DEVICES:
        ok, why = plays(supported, schemes, systems)
        print(f"  {device}: {'plays' if ok else 'fails'} ({why})")
for name, schemes, systems in [("no systems", ["cbcs"], []), ("unknown system", ["cbcs"], ["marlin"]), ("unknown scheme", ["cbc1"], ["widevine"])]:
    try:
        check_plan(schemes, systems)
    except ValueError as e:
        print(f"{name}: refused: {e}")
# @end
