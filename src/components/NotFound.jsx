import { ArrowRight } from './icons.jsx'
import { VECTORAI360_URL } from '../lib/vectorai360.js'

export default function NotFound() {
  return (
    <section className="nf">
      <div className="container nf-inner reveal">
        <div className="nf-code" aria-hidden="true">404</div>
        <span className="eyebrow">Error</span>
        <h1 className="h1">
          Page <mark>not found</mark>
        </h1>
        <p className="lead">
          The page you&rsquo;re looking for doesn&rsquo;t exist, or has been moved to a new address.
        </p>
        <div className="nf-cta">
          <a className="btn btn-primary" href={VECTORAI360_URL} target="_blank" rel="noopener noreferrer">
            Back to Home <ArrowRight size={16} />
          </a>
          <a className="btn btn-ghost" href={VECTORAI360_URL} target="_blank" rel="noopener noreferrer">Contact Us</a>
        </div>
      </div>
    </section>
  )
}
