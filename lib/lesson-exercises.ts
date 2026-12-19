import { readFile } from "node:fs/promises"
import path from "node:path"
import type { ExerciseData, ExerciseSpec, RunLang } from "@/lib/lesson-types"

const EXT: Record<RunLang, string> = { ts: "ts", python: "py" }

/** Build-time loader: reads exercises/<name>/{tests.json, starter/solution/prelude.<ext>}. Call from server components only. */
export async function loadExercises(lessonDir: string, names: string[]): Promise<Record<string, ExerciseData>> {
  const read = (dir: string, file: string) => readFile(path.join(dir, file), "utf8")
  const entries = await Promise.all(
    names.map(async (name): Promise<[string, ExerciseData]> => {
      const dir = path.join(process.cwd(), lessonDir, "exercises", name)
      const spec: ExerciseSpec = JSON.parse(await read(dir, "tests.json"))
      const files = Object.fromEntries(
        await Promise.all(
          (Object.keys(EXT) as RunLang[]).map(async (l) => {
            const [starter, solution, prelude] = await Promise.all(
              ["starter", "solution", "prelude"].map((f) => read(dir, `${f}.${EXT[l]}`).catch((e) => (f === "prelude" ? "" : Promise.reject(e)))),
            )
            return [l, { starter, solution, prelude }]
          }),
        ),
      ) as ExerciseData["files"]
      return [name, { ...spec, name, files }]
    }),
  )
  return Object.fromEntries(entries)
}
