import { SearchCommand } from "@/components/search-command"
import { SiteHeader } from "@/components/site/site-header"
import "@/components/site/site.css"

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <a href="#main" className="s-skip">Skip to content</a>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="s-foot">
        <div className="s-wrap">
          <span>learn.everydaycodings</span>
          <span>Some lessons listed are placeholders while they are written.</span>
        </div>
      </footer>
      <SearchCommand />
    </div>
  )
}
