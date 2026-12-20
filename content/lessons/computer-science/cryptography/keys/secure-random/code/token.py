# A key, a reset token and a fair die from Python's secrets module, which uses the operating system's secure generator.
import secrets

# @step key
key = secrets.token_bytes(32)  # @note 32 random bytes from the operating system. Never random.randbytes or random.random for this.
# @end

# @step reset
token = "rst_" + secrets.token_hex(16)  # @note 16 random bytes are 128 bits. Hex writes each byte as two characters. The rst_ prefix is only a label.
other = "rst_" + secrets.token_hex(16)
# @end

# @step die
rolls = [secrets.randbelow(6) + 1 for _ in range(600)]  # @note randbelow(6) gives 0 to 5. CPython's version draws bits and tries again while the number is 6 or more, so there is no modulo bias. Add 1 for faces 1 to 6.
# @end

# @step demo
print("key          :", len(key), "bytes")
print("reset token  :", len(token), "characters, prefix", token[:4])
print("two tokens   :", "differ" if token != other else "SAME")  # @note Two equal tokens would mean the generator is broken, so we print the fact.
print("die rolls    :", len(rolls), "rolls, lowest", min(rolls), "highest", max(rolls))
# @end
