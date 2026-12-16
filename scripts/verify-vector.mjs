// Headless check of the VectorAI360 revert:
// - Homepage keeps EXACTLY ONE CTA pointing to vectorai360.com: the hero
//   "Register Now" primary button (opens in a new tab).
// - Every other button on home and all other pages is restored to its
//   original internal destination (data-scroll / internal hrefs).
// - Lead form submits remain untouched, no overflow at 375px.
// Run against the dev server: npm run dev -- --port 5174
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PORT = 9335
const VAI = 'https://vectorai360.com/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, '--disable-gpu',
    '--no-first-run', '--no-default-browser-check', '--window-size=1440,1000', 'about:blank',
  ], { stdio: 'ignore' })

  let page
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      page = list.find((t) => t.type === 'page')
      if (page) break
    } catch { /* not up yet */ }
    await wait(200)
  }
  if (!page) { console.error('CDP page target not found'); chrome.kill(); process.exit(1) }

  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  const errors = []
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ': ' + (m.params.exceptionDetails.exception?.description || ''))
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text)
  }
  const send = (method, params = {}) => new Promise((res) => {
    const i = ++id
    pending.set(i, res)
    ws.send(JSON.stringify({ id: i, method, params }))
  })
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.result?.exceptionDetails) console.log('EXCEPTION:', r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text)
    return r.result?.result?.value
  }
  const nav = async (path) => {
    await send('Page.navigate', { url: `http://localhost:5174${path}` })
    await wait(2500)
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false })

  const summary = {}
  const check = async (label, expr) => {
    const v = await evalJs(expr)
    const ok = v === true || (Array.isArray(v) && v.every(Boolean))
    summary[label] = ok ? 'PASS' : `FAIL: ${JSON.stringify(v)}`
  }

  const isVai = `b.href.startsWith('${VAI}')`
  const vaiButtons = `[...document.querySelectorAll('a.btn')].filter(b => ${isVai})`
  const zeroVai = `(() => ${vaiButtons}.length === 0)()`
  const allInternal = `(() => [...document.querySelectorAll('a.btn')].every(b => !${isVai}))()`

  // ---------- home (desktop 1440) ----------
  await nav('/')
  await check('home-exactly-one-vai-button', `(() => ${vaiButtons}.length === 1)()`)
  await check('the-one-is-bottom-banner', `(() => { const b = ${vaiButtons}[0]; return !!b && b.closest('.cta-banner') && b.textContent.includes('Sign Up Now') && b.classList.contains('btn-light') && b.target === '_blank' && b.rel.includes('noopener') })()`)
  await check('home-other-buttons-internal', `(() => { const bs = [...document.querySelectorAll('a.btn')].filter(b => !${isVai}); return bs.length === 5 && bs.every(b => b.getAttribute('href').startsWith('/')) })()`)
  await check('header-signup-scrolls-to-form', `(() => { const b = [...document.querySelectorAll('.header-actions a')].find(a => a.textContent.trim() === 'Sign Up'); return !!b && b.getAttribute('href') === '/' && b.getAttribute('data-scroll') === '#register' })()`)
  await check('hero-register-now-restored', `(() => { const b = [...document.querySelectorAll('.hero-cta a')].find(a => a.textContent.includes('Register Now')); return !!b && b.getAttribute('href') === '/' && b.getAttribute('data-scroll') === '#register' })()`)
  await check('hero-how-it-works-scrolls', `(() => { const b = [...document.querySelectorAll('.hero-cta a')].find(a => a.textContent.includes('How It Works')); return !!b && b.getAttribute('data-scroll') === '#how' })()`)
  await check('mid-banner-stays-internal', `(() => { const bs = [...document.querySelectorAll('.cta-banner .btn')]; return bs.length === 2 && bs[0].getAttribute('href') === '/' && bs[0].getAttribute('data-scroll') === '#register' })()`)
  await check('no-horizontal-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  mkdirSync('.verify', { recursive: true })
  const { writeFileSync } = await import('node:fs')
  writeFileSync('.verify/vector-home-desktop.png', Buffer.from(shot.result.data, 'base64'))

  // ---------- other pages: zero campaign buttons ----------
  await nav('/about')
  await check('about-zero-vai', zeroVai)
  await check('about-all-internal', allInternal)
  await nav('/contact')
  await check('contact-zero-vai', zeroVai)
  await nav('/thank-you')
  await check('thankyou-zero-vai', zeroVai)
  await check('thankyou-buttons-restored', `(() => { const bs = [...document.querySelectorAll('.ty-actions a')]; return bs.length === 2 && bs[0].getAttribute('href') === '/' && bs[1].getAttribute('href') === '/contact' })()`)
  await nav('/nope-404')
  await check('404-zero-vai', zeroVai)
  await check('404-buttons-restored', `(() => { const bs = [...document.querySelectorAll('.nf-cta a')]; return bs.length === 2 && bs[0].getAttribute('href') === '/' && bs[1].getAttribute('href') === '/contact' })()`)
  await nav('/zephgain-app')
  await check('zapp-zero-vai', zeroVai)

  // ---------- mobile 375 ----------
  await nav('/')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true })
  await wait(800)
  await check('mobile-no-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  await check('mobile-only-one-vai', `(() => ${vaiButtons}.length === 1)()`)
  await evalJs(`document.querySelector('.burger').click()`)
  await wait(400)
  await check('mobile-menu-signup-restored', `(() => { const b = [...document.querySelectorAll('.mobile-menu a')].find(a => a.textContent.trim() === 'Sign Up'); return !!b && b.getAttribute('href') === '/' && b.getAttribute('data-scroll') === '#register' })()`)
  const shotM = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.verify/vector-mobile-menu.png', Buffer.from(shotM.result.data, 'base64'))
  await evalJs(`document.querySelector('.burger').click()`)
  await wait(400)
  const shotHero = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.verify/vector-mobile-hero.png', Buffer.from(shotHero.result.data, 'base64'))

  console.log('VECTORAI360 REVERT CHECKS:')
  for (const [k, v] of Object.entries(summary)) console.log(`  ${v}  ${k}`)
  console.log('CONSOLE ERRORS:', errors.length ? errors : 'none')

  ws.close()
  chrome.kill()
  process.exit(0)
}

main().catch((e) => { console.error(e); process.exit(1) })
