import hashlib

# The sample replies: made up for this lesson, except that the hash of "password" is real. No network is used.
REPLIES = {
    "5BAA6": [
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
    ],
    "D8EEF": [
        "147C2AB7E84CAE79E55F640EBF03967CAEF:267",
        "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157",
        "6A1CF7FC98B6A3ACD88752500E445782DEE:101",
        "6A3AA2D3DEFFE57EC8D31FAF7EB4146A840:327",
        "DAAFBF599660D547AAF18A1E63878F3F310:153",
        "EC768E494BB6658507312503C8D21E46914:80",
        "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305",
    ],
}

def fetch_range(prefix):
    return "\r\n".join(REPLIES.get(prefix, []))

# @step hash
def sha1_hex(password):
    return hashlib.sha1(password.encode("utf-8")).hexdigest().upper()  # @note SHA-1 of the UTF-8 bytes, in upper-case hex: 40 characters. The service uses this form.
# @end

# @step split
def split_hash(h):
    return h[:5], h[5:]  # @note The prefix goes to the service. The 35-character suffix never leaves this machine.
# @end

# @step parse
def parse_range(body):
    rows, seen = [], set()
    for line in body.splitlines():
        suffix, _, count = line.strip().partition(":")
        if len(suffix) != 35 or not all(c in "0123456789abcdefABCDEF" for c in suffix):
            continue  # @note Blank lines and junk are skipped, not trusted.
        if not count.isdigit() or len(count) > 15:
            continue
        suffix = suffix.upper()
        if suffix not in seen:
            seen.add(suffix)
            rows.append((suffix, int(count)))
    return rows
# @end

# @step find
def count_in(rows, suffix):
    for s, count in rows:
        if s == suffix.upper():
            return count  # @note A padding row has count 0, so it can never look like a match.
    return 0
# @end

# @step check
def check(password):
    prefix, suffix = split_hash(sha1_hex(password))
    rows = parse_range(fetch_range(prefix))
    return prefix, suffix, rows, count_in(rows, suffix)
# @end

for pw in ["password", "violet-teapot-marsh-47"]:
    h = sha1_hex(pw)
    prefix, suffix, rows, n = check(pw)
    pad = sum(1 for _, c in rows if c == 0)
    print(pw)
    print(f"  sha-1   {h}")
    print(f"  prefix  {prefix} (sent)")
    print(f"  suffix  {suffix} (kept)")
    print(f"  reply   {len(rows)} lines, {pad} padding")
    print(f"  found   {n} times: {'breached' if n > 0 else 'not breached'}")
print("edge cases")
print(f"  empty reply            : {count_in(parse_range(''), '1E4C9B93F3F0682250B6CF8331B7EE68FD8')}")
print(f"  lower-case suffix      : {count_in(parse_range(fetch_range('5BAA6')), '1e4c9b93f3f0682250b6cf8331b7ee68fd8')}")
print(f"  junk and blank lines   : {len(parse_range(chr(10) + 'oops' + chr(10) + 'AB:3' + chr(10) + REPLIES['D8EEF'][0] + ':x' + chr(10) + REPLIES['D8EEF'][1]))} usable row")
print(f"  padding row asked for  : {count_in(parse_range(fetch_range('5BAA6')), '5C2B0D3F1A9E47B8826D0F13A5E7C940B21')}")
print(f"  repeated suffix        : {count_in(parse_range(REPLIES['D8EEF'][0] + chr(10) + REPLIES['D8EEF'][0][:35] + ':999'), '147C2AB7E84CAE79E55F640EBF03967CAEF')}")
print(f"  empty password         : {split_hash(sha1_hex(''))[0]}")
