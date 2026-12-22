# A tiny blockchain: blocks linked by hashes, a Merkle root of transactions, proof of work, and a checker. Standard library only.
# Each block's hash is SHA-256 of "previous hash | Merkle root | nonce". A block counts only if its hash starts with K zero bits.
import hashlib

K = 8  # difficulty: the hash must start with 8 zero bits, two hex zeros
ZERO = "0" * 64
TXS = [
    ["alice pays bob 5", "bob pays carol 2"],
    ["carol pays dave 1"],
    ["dave pays alice 1", "alice pays erin 3"],
    ["erin pays bob 2"],
]

# @step hash
def sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()

def zero_bits(h: str) -> int:
    n = 0
    for c in h:
        v = int(c, 16)
        if v == 0:
            n += 4  # @note A hex zero is four zero bits.
        else:
            return n + 4 - v.bit_length()  # @note Inside the first other digit, count the zeros in front of its first 1.
    return n

def merkle_root(txs: list) -> str:
    if not txs:
        return sha("")  # @note An empty block still has a root, so the checker never crashes on it.
    level = [sha(t) for t in txs]
    while len(level) > 1:
        if len(level) % 2:
            level.append(level[-1])  # @note A lone last hash is paired with itself.
        level = [sha(level[i] + level[i + 1]) for i in range(0, len(level), 2)]
    return level[0]

def block_hash(prev: str, txs: list, nonce: int) -> str:
    return sha(f"{prev}|{merkle_root(txs)}|{nonce}")  # @note Three things go in: the link, the transactions (as one root) and the nonce.
# @end

# @step mine
def mine(prev: str, txs: list, k: int) -> int:
    nonce = 0
    while zero_bits(block_hash(prev, txs, nonce)) < k:
        nonce += 1  # @note No shortcut exists: try the next number. On average 2 to the power k tries.
    return nonce
# @end

# @step verify
def first_bad(blocks: list, k: int) -> str:
    for i, (prev, txs, nonce) in enumerate(blocks):
        before = ZERO if i == 0 else block_hash(*blocks[i - 1])
        if prev != before:
            return f"block {i + 1} (link)"  # @note This block points at a hash that is not the block before it.
        if zero_bits(block_hash(prev, txs, nonce)) < k:
            return f"block {i + 1} (work)"  # @note The block's own hash does not start with k zero bits. k comes from the checker, never from the block.
    return "none"
# @end

# @step run
blocks, prev, tries = [], ZERO, []
for i, txs in enumerate(TXS):
    nonce = mine(prev, txs, K)
    blocks.append((prev, txs, nonce))
    prev = block_hash(prev, txs, nonce)
    tries.append(nonce + 1)
    print(f"block {i + 1}: nonce {nonce}, hash {prev[:12]}, tries {nonce + 1}")
print("first bad block, as mined          :", first_bad(blocks, K))

edited = ["carol pays dave 100"]
forged = [blocks[0], (blocks[1][0], edited, blocks[1][2])] + blocks[2:]
print("block 2 edited, nonce kept         :", first_bad(forged, K))

first = block_hash(*blocks[0])
alone = [blocks[0], (first, edited, mine(first, edited, K))] + blocks[2:]
print("block 2 mined again, rest kept     :", first_bad(alone, K))

relinked, prev = [blocks[0]], first  # fix every link but do no work
for (_, txs, nonce) in [(0, edited, blocks[1][2])] + blocks[2:]:
    relinked.append((prev, txs, nonce))
    prev = block_hash(prev, txs, nonce)
print("links fixed, no work done          :", first_bad(relinked, K))
print("same chain, checker told K = 0     :", first_bad(relinked, 0), "(so never read K from the block)")

redo, prev, spent = blocks[:1], first, 0
for txs in [edited] + TXS[2:]:
    nonce = mine(prev, txs, K)
    redo.append((prev, txs, nonce))
    prev = block_hash(prev, txs, nonce)
    spent += nonce + 1
print(f"blocks 2 to 4 mined again          : {first_bad(redo, K)}, {spent} tries (the honest blocks 2 to 4 took {sum(tries[1:])})")
print("empty list of blocks               :", first_bad([], K))
# @end
