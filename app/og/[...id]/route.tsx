import { ImageResponse } from "next/og"
import { entries } from "@/lib/catalog"

// Social card per subtopic/lesson, served at /og/<entry id>. A route handler because the
// opengraph-image file convention is not allowed inside a catch-all segment.
const size = { width: 1200, height: 630 }

export function generateStaticParams() {
  return entries
    .filter((e) => e.kind === "subtopic" || e.kind === "lesson")
    .map((e) => {
      return { id: e.id.split("/") }
    })
}

// Real AES example bytes (FIPS 197 round 1, after SubBytes) for the motif.
const GRID = ["d4", "e0", "b8", "1e", "27", "bf", "b4", "41", "11", "98", "5d", "52", "ae", "f1", "e5", "30"]

export async function GET(_req: Request, { params }: { params: Promise<{ id: string[] }> }) {
  const { id } = await params
  const entry = entries.find((e) => e.id === id.join("/"))
  const title = entry?.title ?? "learn.everydaycodings"
  const trail = entry ? entry.path.join(" › ") : ""

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0e1217", color: "#e9edf3", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 48 }}>
          <div style={{ display: "flex", fontSize: 28, color: "#a3adbd" }}>{trail}</div>
          <div style={{ display: "flex", fontSize: title.length > 32 ? 64 : 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#86abff" }}>learn.everydaycodings.com</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 360, height: 360, alignSelf: "center", gap: 8 }}>
          {GRID.map((b, i) => (
            <div
              key={i}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 10, fontSize: 28, fontFamily: "monospace",
                background: i % 5 === 0 ? "#1b2643" : "#151a22", border: `2px solid ${i % 5 === 0 ? "#86abff" : "#364051"}`, color: i % 5 === 0 ? "#86abff" : "#e9edf3",
              }}
            >
              {b}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  )
}
