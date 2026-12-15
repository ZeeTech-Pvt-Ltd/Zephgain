import { ArrowRight } from './icons.jsx'
import { VECTORAI360_URL } from '../lib/vectorai360.js'

export default function CtaBanner({ eyebrow, title, text, cta }) {
  return (
    <section className="section">
      <div className="container">
        <div className="cta-banner reveal">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
          <a className="btn btn-light" href={VECTORAI360_URL} target="_blank" rel="noopener noreferrer">
            {cta} <ArrowRight />
          </a>
        </div>
      </div>
    </section>
  )
}
