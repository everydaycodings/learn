# nums are locked letters. Return the word, in capital letters.
def decrypt_word(nums, n, d):
    return "".join(chr(mod_pow(c, d, n) + 64) for c in nums)
