// External link to VectorAI360, reused across every CTA group on the site.
// `variant` picks an existing button style: ghost on light backgrounds,
// light on the gradient CTA banners.
export const VECTORAI360_URL = 'https://vectorai360.com/'

export default function VectorAiButton({ variant = 'ghost', className = '' }) {
  return (
    <a
      className={`btn ${variant === 'light' ? 'btn-light' : 'btn-ghost'} ${className}`.trim()}
      href={VECTORAI360_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      VectorAI360
    </a>
  )
}
