// Registry of lessons that have real content. Entries not listed here keep the "being written" placeholder.
import type { LessonDef } from "@/lib/lesson-types"
import { meta as aesMeta } from "@/content/lessons/computer-science/cryptography/symmetric/aes-rounds/meta"
import { meta as modesMeta } from "@/content/lessons/computer-science/cryptography/symmetric/block-modes/meta"
import { Nutshell } from "@/components/lesson/aes/nutshell"
import { ModesHero } from "@/components/lesson/modes/hero"

export type { LessonDef }

export const lessonRegistry: Record<string, LessonDef> = {
  "computer-science/cryptography/symmetric/aes-rounds": {
    dir: "content/lessons/computer-science/cryptography/symmetric/aes-rounds",
    meta: aesMeta,
    Hero: Nutshell,
    load: () => import("@/content/lessons/computer-science/cryptography/symmetric/aes-rounds/lesson.mdx"),
  },
  "computer-science/cryptography/symmetric/block-modes": {
    dir: "content/lessons/computer-science/cryptography/symmetric/block-modes",
    meta: modesMeta,
    Hero: ModesHero,
    load: () => import("@/content/lessons/computer-science/cryptography/symmetric/block-modes/lesson.mdx"),
  },
}
