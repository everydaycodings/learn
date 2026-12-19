// Build-time loader: reads a lesson's code/<base>.<ext> files, strips @step/@end/@note markers,
// and highlights with Shiki. Call from server components only.
import { readFile } from "node:fs/promises"
import path from "node:path"
import { createCssVariablesTheme, createHighlighter, type BundledLanguage, type ThemedToken } from "shiki"
import type { CodeListing, LangId } from "@/lib/lesson-types"

const LANGS: Record<LangId, { ext: string; shiki: BundledLanguage }> = {
  python: { ext: "py", shiki: "python" },
  c: { ext: "c", shiki: "c" },
  rust: { ext: "rs", shiki: "rust" },
  go: { ext: "go", shiki: "go" },
  ts: { ext: "ts", shiki: "typescript" },
}

// Colours come from --shiki-* variables (components/lesson/code-theme.css).
const theme = createCssVariablesTheme({ name: "css-variables", variablePrefix: "--shiki-", variableDefaults: {}, fontStyle: true })

let highlighter: ReturnType<typeof createHighlighter> | undefined
const getHighlighter = () =>
  (highlighter ??= createHighlighter({ themes: [theme], langs: Object.values(LANGS).map((l) => l.shiki) }))

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const STEP = /^\s*(?:#|\/\/)\s*@step\s+(\S+)\s*$/
const END = /^\s*(?:#|\/\/)\s*@end\s*$/
const NOTE = /\s*(?:#|\/\/)\s*@note\s+(.*?)\s*$/

export async function loadListings(lessonDir: string, langs: LangId[], base: string): Promise<CodeListing[]> {
  const hl = await getHighlighter()
  const dir = path.join(process.cwd(), lessonDir, "code")
  const verified: Partial<Record<LangId, boolean>> = JSON.parse(await readFile(path.join(dir, `${base}.verified.json`), "utf8").catch(() => "{}"))

  return Promise.all(
    langs.map(async (lang) => {
      const { ext, shiki } = LANGS[lang]
      const filename = `${base}.${ext}`
      const clean: string[] = []
      const regions: CodeListing["regions"] = {}
      const notes: CodeListing["notes"] = {}
      let open: { name: string; start: number } | undefined

      for (const raw of (await readFile(path.join(dir, filename), "utf8")).replace(/\n$/, "").split("\n")) {
        const step = raw.match(STEP)
        if (step) {
          open = { name: step[1], start: clean.length + 1 }
        } else if (END.test(raw)) {
          if (open) regions[open.name] = [open.start, clean.length]
          open = undefined
        } else {
          const note = raw.match(NOTE)
          if (note) notes[clean.length + 1] = note[1]
          clean.push(note ? raw.slice(0, note.index) : raw)
        }
      }

      const source = clean.join("\n") + "\n"
      const lines = hl.codeToTokensBase(clean.join("\n"), { lang: shiki, theme }).map((line: ThemedToken[]) =>
        line
          .map((t) => `<span style="color:${t.color}${(t.fontStyle ?? 0) & 1 ? ";font-style:italic" : ""}">${escapeHtml(t.content)}</span>`)
          .join(""),
      )

      return {
        lang,
        filename,
        source,
        lines,
        regions,
        notes,
        verified: verified[lang] === true,
        playground:
          lang === "rust" && !/^\s*use\s+(?!std\b)|extern\s+crate/m.test(source)
            ? "https://play.rust-lang.org/?edition=2021&code=" + encodeURIComponent(source)
            : lang === "go"
              ? "https://go.dev/play/"
              : undefined,
      }
    }),
  )
}
