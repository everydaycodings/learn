import type { MDXComponents } from "mdx/types"

// Lesson components are imported inside each lesson.mdx; only headings get ids here, for the TOC.
const slug = (children: React.ReactNode) =>
  String(Array.isArray(children) ? children.join("") : children).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

const components: MDXComponents = {
  h2: ({ children }) => <h2 id={slug(children)}>{children}</h2>,
  h3: ({ children }) => <h3 id={slug(children)}>{children}</h3>,
}

export function useMDXComponents(): MDXComponents {
  return components
}
