# Given to you: sha256 takes a list of bytes (numbers 0 to 255) and returns its 32 bytes as a list.
# to_hex and from_hex turn a list of bytes into hex text and back, and utf8 turns text into bytes.
import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())

def to_hex(b):
    return bytes(b).hex()

def from_hex(h):
    return list(bytes.fromhex(h))

def utf8(s):
    return list(s.encode())
# leaf_hash(text) is given: the hash of one file, with the 00 tag in front.
def leaf_hash(text):
    return to_hex(sha256([0] + utf8(text)))
# node_hash(left, right) is given: the hash of a pair, with the 01 tag in front.
def node_hash(left, right):
    return to_hex(sha256([1] + from_hex(left) + from_hex(right)))
