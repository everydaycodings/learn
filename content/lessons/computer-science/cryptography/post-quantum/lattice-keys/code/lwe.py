# Toy learning with errors (LWE), from scratch. Not secure: it shows the shape of ML-KEM and nothing more.

# @step params
Q, N, M = 97, 4, 8  # @note The clock has 97 positions. The secret has 4 numbers and the public key has 8 equations.
secret = [3, 1, 4, 2]  # @note The one thing Alice keeps to herself.
BASE_ERROR = [1, -1, 0, 1, -1, 1, 0, -1]  # @note A fixed pattern of small errors, so every language prints the same numbers. Real code draws them at random.

state = 1
def rnd():  # @note A tiny fixed generator, only to get the same "random" numbers everywhere. Never use one like it for secrets.
    global state
    state = (state * 75 + 74) % 65537
    return state

A = [[rnd() % Q for _ in range(N)] for _ in range(M)]  # @note The public matrix: 8 rows, 4 numbers each, anyone may see it.
masks = [rnd() % 256 for _ in range(8)]  # @note Eight "which rows to add" choices, used later to hide eight bits.
# @end

# @step keygen
def make_b(noise):
    return [(sum(a * s for a, s in zip(row, secret)) + e * noise) % Q for row, e in zip(A, BASE_ERROR)]  # @note b = A·s + e. One small error per row is what turns easy equations into a hard puzzle.
# @end

# @step encrypt
def encrypt(b, bit, mask):
    rows = [i for i in range(M) if (mask >> i) & 1]  # @note Bit i of the mask says whether row i is used.
    u = [sum(A[i][j] for i in rows) % Q for j in range(N)]  # @note Add the chosen rows of A: this is the public part of the ciphertext.
    v = (sum(b[i] for i in rows) + bit * (Q // 2)) % Q  # @note Add the same rows of b, then turn half a clock (48) for a 1. A 0 adds nothing.
    return u, v
# @end

# @step decrypt
def decrypt(u, v):
    d = (v - sum(a * s for a, s in zip(u, secret))) % Q  # @note Taking away u·s cancels the equations and leaves the bit plus the added-up errors.
    dist = min(d, Q - d)  # @note How far d is from 0, going the short way round the clock.
    return (1 if dist > Q // 4 else 0), d, dist  # @note Near 0 is a 0. More than a quarter turn away is a 1.
# @end

b = make_b(1)
print("secret   :", *secret)
print("public b :", *b)
u, v = encrypt(b, 1, 0b00101101)
print(f"bit 1    : u = {' '.join(map(str, u))}, v = {v}")
bit, d, dist = decrypt(u, v)
print(f"decrypted: {bit} (v - u.s = {d}, distance from 0 is {dist})")

# @step share
key_bits = [1, 0, 1, 1, 0, 0, 1, 0]  # @note Bob picks 8 secret bits. They become a one-byte key.
sealed = [encrypt(b, bit, masks[k]) for k, bit in enumerate(key_bits)]  # @note Each bit is hidden with its own subset of rows. These 8 pairs travel to Alice.
got = [decrypt(u, v)[0] for u, v in sealed]  # @note Alice reads the 8 bits back with her secret.
as_byte = lambda bits: int("".join(map(str, bits)), 2)
print("key sent :", format(as_byte(key_bits), "02x"))
print("key got  :", format(as_byte(got), "02x"))
# @end

# @step noise
for noise in (1, 9):
    bn = make_b(noise)  # @note Same secret, same matrix, bigger errors.
    wrong = sum(decrypt(*encrypt(bn, bit, mask))[0] != bit for mask in range(256) for bit in (0, 1))  # @note Try every subset of rows and both bits, count wrong answers.
    print(f"noise {noise}  : {wrong} of 512 read wrong")  # @note Once the added-up error can pass a quarter turn (24), some subsets break.
# @end
