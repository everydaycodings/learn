// The lesson's one key and one tree, from lib/hashsig.ts. Computed on the server and the client (16 hashes, then 4 keys).
import { MESSAGE, buildTree, digestBits, lamportKeygen, lamportSign } from "@/lib/hashsig"

export const KEY = lamportKeygen()
export const TREE = buildTree()
export const BITS_OF_MESSAGE = digestBits(MESSAGE)
export const SIG = lamportSign(KEY.sk, BITS_OF_MESSAGE)
