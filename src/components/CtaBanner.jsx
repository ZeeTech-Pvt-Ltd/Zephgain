import { ArrowRight } from './icons.jsx'

// Optional `href` retargets the button (e.g. the campaign link on the
// homepage's final banner). Default keeps the original in-page scroll to
// the registration form.
export default function CtaBanner({ eyebrow, title, text, cta, href }) {
  return (
    <section className="section">
      <div className="container">
        <div className="cta-banner reveal">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
          <a
            className="btn btn-light"
            href={href || '/'}
            data-scroll={href ? undefined : '#register'}
            {...(href ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {cta} <ArrowRight />
          </a>
        </div>
      </div>
    </section>
  )
}
