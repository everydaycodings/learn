// Three questions a site asks, in order, with alice at example.com. Static.
import "./authn.css"
export function SplitFigure() {
  return (
    <figure className="an-fig" aria-label="Identification, authentication and authorization">
      <ol className="an-split">
        <li><b>1. Identification</b><span>A claim: “I am alice.” Anyone can type it.</span><span className="an-code mono">username = alice</span></li>
        <li><b>2. Authentication</b><span>Proof that the claim is true. This lesson is about this step.</span><span className="an-code mono">fail: 401 Unauthorized</span></li>
        <li><b>3. Authorization</b><span>What the proven user may do. “Alice may read her own page, not /admin.”</span><span className="an-code mono">fail: 403 Forbidden</span></li>
      </ol>
      <p className="u-cap">The order matters. A site cannot decide what alice may do before it knows it is alice.</p>
    </figure>
  )
}
