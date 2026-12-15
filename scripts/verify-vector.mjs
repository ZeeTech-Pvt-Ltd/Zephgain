// Headless check of the VectorAI360 buttons via CDP - every CTA group must
// carry the external link (header, hero, banners, thank-you, 404), with the
// right href/target, no console errors, and no horizontal overflow at 375px.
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

  // ---------- home (desktop 1440) ----------
  await nav('/')
  await check('header-button', `(() => { const b = [...document.querySelectorAll('.header-actions a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' && b.target === '_blank' && b.rel.includes('noopener') })()`)
  await check('hero-button', `(() => { const b = [...document.querySelectorAll('.hero-cta a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' && b.target === '_blank' })()`)
  await check('banner-buttons', `(() => { const bs = [...document.querySelectorAll('.cta-banner a')].filter(a => a.textContent.includes('VectorAI360')); return bs.length === 2 && bs.every(b => b.href === '${VAI}' && b.target === '_blank') })()`)
  await check('no-horizontal-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  await check('header-no-overlap', `(() => { const g = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right } }; const nav = g('.nav'), act = g('.header-actions'); return nav.l >= 0 && nav.r <= act.l + 1 })()`)
  await check('header-buttons-visible', `(() => { const bs = [...document.querySelectorAll('.header-actions a')]; return bs.length === 2 && bs.every(b => getComputedStyle(b).display !== 'none') })()`)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  mkdirSync('.verify', { recursive: true })
  const { writeFileSync } = await import('node:fs')
  writeFileSync('.verify/vector-home-desktop.png', Buffer.from(shot.result.data, 'base64'))

  // ---------- about + thank-you + 404 (banner / action groups) ----------
  await nav('/about')
  await check('banner-on-route-page', `(() => { const b = [...document.querySelectorAll('.cta-banner a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' })()`)
  await nav('/thank-you')
  await check('thankyou-button', `(() => { const b = [...document.querySelectorAll('.ty-actions a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' && b.target === '_blank' })()`)
  await nav('/nope-404')
  await check('404-button', `(() => { const b = [...document.querySelectorAll('.nf-cta a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' && b.target === '_blank' })()`)

  // ---------- mobile 375 ----------
  await nav('/')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true })
  await wait(800)
  await check('mobile-no-overflow', `(() => document.documentElement.scrollWidth <= window.innerWidth)()`)
  await check('mobile-header-hidden', `(() => { const b = [...document.querySelectorAll('.header-actions a')].find(a => a.textContent.includes('VectorAI360')); return !b || getComputedStyle(b).display === 'none' })()`)
  // open the burger menu, then look for the VectorAI360 link inside it
  await evalJs(`document.querySelector('.burger').click()`)
  await wait(400)
  await check('mobile-menu-link', `(() => { const b = [...document.querySelectorAll('.mobile-menu a')].find(a => a.textContent.includes('VectorAI360')); return !!b && b.href === '${VAI}' && b.target === '_blank' })()`)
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
