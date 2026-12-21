// Values shared by the figures of this lesson, all from lib/detect.ts and lib/stego.ts.
import { H, MESSAGE, W, embed, makePicture, toBytes } from "@/lib/stego"
import { isolated, relation } from "@/lib/detect"

export { H, W, MESSAGE }
export const cover = makePicture().px
export const stego = embed(cover, toBytes(MESSAGE))
/** Isolated bits of the red-green picture of `px` that the clean cover does not already have. */
export const newMarks = (px: number[]) => {
  const before = new Set(isolated(relation(cover, 0, 1), W))
  return isolated(relation(px, 0, 1), W).filter((i) => !before.has(i))
}
export const redGreen = (px: number[]) => relation(px, 0, 1)
