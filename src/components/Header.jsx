import { useEffect, useMemo, useState } from 'react'
import Logo from './Logo.jsx'
import useScrollSpy from '../hooks/useScrollSpy.js'
import { nav } from '../data/content.js'
import VectorAiButton, { VECTORAI360_URL } from './VectorAiButton.jsx'

export default function Header({ route = 'home' }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const ids = useMemo(() => ['top', 'how', 'experience', 'priorities', 'portfolio'], [])
  const active = useScrollSpy(ids)

  // Route links (/about, /contact…) are active on their own page; home
  // sections (Home -> top, …) are active via scroll-spy on the home page.
  // Links that scroll use the data-scroll target for the check.
  const isActive = (item) => {
    if (item.scroll) return route === 'home' && active === item.scroll.slice(1)
    if (item.href === '/') return route === 'home' && active === 'top'
    if (item.href.startsWith('/')) return route === item.href.slice(1)
    return route === 'home' && active === item.href.slice(1)
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // lock body scroll while the mobile menu is open
  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen)
    return () => document.body.classList.remove('menu-open')
  }, [menuOpen])

  return (
    <header className={`header ${scrolled ? 'scrolled' : ''}`} id="header">
      <div className="container header-inner">
        <Logo />

        <nav className="nav" aria-label="Primary">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              data-scroll={item.scroll || undefined}
              className={isActive(item) ? 'active' : ''}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <a className="btn btn-primary btn-signup" href="/" data-scroll="#register">Sign Up</a>
          <VectorAiButton className="btn-signup" />
          <button
            className={`burger ${menuOpen ? 'open' : ''}`}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>

      <nav className={`mobile-menu container ${menuOpen ? 'open' : ''}`} aria-label="Mobile">
        {nav.map((item) => (
          <a key={item.href} href={item.href} data-scroll={item.scroll || undefined} onClick={() => setMenuOpen(false)}>
            {item.label}
          </a>
        ))}
        <a href="/" data-scroll="#register" onClick={() => setMenuOpen(false)}>Sign Up</a>
        <a href={VECTORAI360_URL} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}>VectorAI360</a>
      </nav>
    </header>
  )
}
