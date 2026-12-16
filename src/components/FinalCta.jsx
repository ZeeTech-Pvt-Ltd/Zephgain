import CtaBanner from './CtaBanner.jsx'
import { VECTORAI360_URL } from '../lib/vectorai360.js'

// The homepage's bottom CTA - the one campaign button kept on the site.
export default function FinalCta() {
  return (
    <CtaBanner
      eyebrow="Your first trade"
      title="Is Closer Than You Think"
      text="Register in about two minutes and let the AI take it from there. Availability is currently limited to verified residents of Australia."
      cta="Sign Up Now"
      href={VECTORAI360_URL}
    />
  )
}
