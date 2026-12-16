import Link from "next/link"

export default function NotFound() {
  return (
    <div className="s-wrap s-page">
      <h1>That page doesn’t exist.</h1>
      <p className="s-page-lede">
        The link may be old, or the lesson may have moved. Search for it with <kbd>/</kbd>, or start again from the{" "}
        <Link href="/">home page</Link>.
      </p>
    </div>
  )
}
