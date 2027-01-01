// Shared lead-submission helper for the Zephgain signup/contact forms.
// Posts JSON to the meridianc integration endpoint, which assigns the real
// account password and the visitor's IP server-side.
const ENDPOINT = 'https://meridianc-au.com/webactive-gb.php'
const OFFER_NAME = 'ZephgainAu-Site'
// The site's own domain - must stay the domain, never the page URL
// (the page URL goes in custom2 only).
const OFFER_WEBSITE = 'zephgain-au.com'
const ACCOUNT_PASSWORD = 'Lh23s3' // backend default; overridden server-side anyway

// Campaign A/B variant tag for custom3 - the client assigned variant "a".
const AB_VARIANT = 'a'

// custom1 (site domain) and custom2 (page URL) are read at call time, never
// at module load, so the build prerender - which imports this module in
// Node.js - never touches the browser-only `window`.
export async function submitLead({ firstName, lastName, email, phone }) {
  const hasWindow = typeof window !== 'undefined'
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      firstName,
      lastName,
      phone,
      offerName: OFFER_NAME,
      offerWebsite: OFFER_WEBSITE,
      custom1: hasWindow ? window.location.hostname : '',
      custom2: hasWindow ? window.location.href : '',
      custom3: AB_VARIANT,
      password: ACCOUNT_PASSWORD,
    }),
  })
  return res.json()
}
