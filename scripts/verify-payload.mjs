// Dry-run check for the lead payload: verifies submitLead sends the client's
// required structure without touching the live endpoint. `fetch` and `window`
// are stubbed, so no real lead is created.
// Run from the project root: node scripts/verify-payload.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// --- Part 1: browser-like environment (window defined) ---
globalThis.window = {
  location: { hostname: 'zephgain-au.com', href: 'https://zephgain-au.com/faq' },
}

let captured = null
globalThis.fetch = async (url, init) => {
  captured = { url, headers: init.headers, body: JSON.parse(init.body) }
  return { json: async () => ({ status: 'success' }) }
}

const { submitLead } = await import('../src/lib/submitLead.js')
const res = await submitLead({
  firstName: 'Dry',
  lastName: 'Run',
  email: 'dry-run@example.com',
  phone: '61400123456',
})

assert.equal(res.status, 'success')
assert.equal(captured.url, 'https://meridianc-au.com/webactive-gb.php')
assert.equal(captured.headers['Content-Type'], 'application/json')
assert.equal(captured.body.email, 'dry-run@example.com')
assert.equal(captured.body.firstName, 'Dry')
assert.equal(captured.body.lastName, 'Run')
assert.equal(captured.body.phone, '61400123456')
assert.equal(captured.body.offerName, 'ZephgainAu-Site')
assert.equal(captured.body.offerWebsite, 'zephgain-au.com') // site domain, never the page URL
assert.notEqual(captured.body.offerWebsite, captured.body.custom2) // page URL must live only in custom2
assert.equal(captured.body.custom1, 'zephgain-au.com') // current domain
assert.equal(captured.body.custom2, 'https://zephgain-au.com/faq') // current page URL
assert.equal(captured.body.custom3, 'a') // client-assigned variant
assert.equal(captured.body.password, 'Lh23s3') // unchanged, as agreed
console.log('PAYLOAD OK:', JSON.stringify(captured.body, null, 2))

// --- Part 2: prerender safety (no window, like the SSR build) ---
// Runs in a fresh Node process where `window` is undefined; submitLead must
// still work (sending empty custom1/custom2) and never throw.
const out = execFileSync(
  process.execPath,
  [
    '--input-type=module',
    '-e',
    `
    globalThis.fetch = async () => ({ json: async () => ({ status: 'ok' }) })
    const { submitLead } = await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'src/lib/submitLead.js')).href)})
    const r = await submitLead({ firstName: 'S', lastName: 'R', email: 's@r.co', phone: '61400000000' })
    console.log('SSR status:', r.status)
    `,
  ],
  { encoding: 'utf8' },
)
console.log('SSR-SAFE:', out.trim())
console.log('ALL PAYLOAD CHECKS PASSED')
