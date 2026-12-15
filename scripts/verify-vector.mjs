// Headless check that every CTA button on the site points to vectorai360.com:
// all `a.btn` anchors (header, hero, banners, thank-you, 404, about,
// portfolio, zephgain-app) must carry the campaign href + target=_blank, no
// leftover "VectorAI360" label text anywhere, no console errors, and no
// horizontal overflow at 375px.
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

  // All `a.btn` anchors must point at the campaign URL; submit buttons are
  // `<button>` elements and are deliberately excluded (lead flow stays live).
  const allBtns = `(() => { const bs = [...document.querySelectorAll('a.btn')]; return bs.length > 0 && bs.every(b => b.href === '${VAI}' && b.target === '_blank' && b.rel.includes('noopener')) })()`
  const noLeftoverLabel = `(() => !document.body.textContent.includes('VectorAI360'))()`

  // ---------- home (desktop 1440) ----------
  await nav('/')
  await check('home-all-buttons-to-vai', allBtns)
  await check('home-button-count', `(() => document.querySelectorAll('a.btn').length === 6)()`) // header 1 + hero 2 + portfolio 1 + banners 2
  await check('home-no-vectorai360-label', noLeftoverLabel)
  await check('no-horizontal-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  await check('header-no-overlap', `(() => { const g = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right } }; const nav = g('.nav'), act = g('.header-actions'); return nav.l >= 0 && nav.r <= act.l + 1 })()`)
  await check('header-button-visible', `(() => { const b = document.querySelector('.header-actions a.btn'); return !!b && getComputedStyle(b).display !== 'none' })()`)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  mkdirSync('.verify', { recursive: true })
  const { writeFileSync } = await import('node:fs')
  writeFileSync('.verify/vector-home-desktop.png', Buffer.from(shot.result.data, 'base64'))

  // ---------- other pages ----------
  await nav('/about')
  await check('about-all-buttons-to-vai', allBtns)
  await nav('/contact')
  await check('contact-all-buttons-to-vai', allBtns)
  await nav('/thank-you')
  await check('thankyou-all-buttons-to-vai', allBtns)
  await nav('/nope-404')
  await check('404-all-buttons-to-vai', allBtns)
  await nav('/zephgain-app')
  await check('zapp-all-buttons-to-vai', allBtns)

  // ---------- mobile 375 ----------
  await nav('/')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true })
  await wait(800)
  await check('mobile-no-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  await check('mobile-header-hidden', `(() => { const b = document.querySelector('.header-actions a.btn'); return !b || getComputedStyle(b).display === 'none' })()`)
  await evalJs(`document.querySelector('.burger').click()`)
  await wait(400)
  await check('mobile-menu-signup-to-vai', `(() => { const b = [...document.querySelectorAll('.mobile-menu a')].find(a => a.textContent.trim() === 'Sign Up'); return !!b && b.href === '${VAI}' && b.target === '_blank' })()`)
  const shotM = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.verify/vector-mobile-menu.png', Buffer.from(shotM.result.data, 'base64'))
  await evalJs(`document.querySelector('.burger').click()`)
  await wait(400)
  const shotHero = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync('.verify/vector-mobile-hero.png', Buffer.from(shotHero.result.data, 'base64'))

  console.log('VECTORAI360 CHECKS:')
  for (const [k, v] of Object.entries(summary)) console.log(`  ${v}  ${k}`)
  console.log('CONSOLE ERRORS:', errors.length ? errors : 'none')

  ws.close()
  chrome.kill()
  process.exit(0)
}

main().catch((e) => { console.error(e); process.exit(1) })
