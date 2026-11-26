import { useEffect, useRef } from 'react'
import { countries } from '../data/countries.js'

// Only codes the picker can actually render may be applied.
const knownCodes = new Set(countries.map(([code]) => code))

const normalise = (value) => String(value ?? '').trim().toUpperCase()

async function fromIpapi() {
  const res = await fetch('https://ipapi.co/json/')
  if (!res.ok) return ''
  const data = await res.json()
  return normalise(data?.country_code || data?.country)
}

async function fromIpinfo() {
  const res = await fetch('https://ipinfo.io/json')
  if (!res.ok) return ''
  const data = await res.json()
  return normalise(data?.country)
}

// Detection is best effort: any failure just returns an empty string and the
// form keeps its default country. It never throws and never blocks the form.
export async function detectCountryCode() {
  for (const lookup of [fromIpapi, fromIpinfo]) {
    try {
      const code = await lookup()
      if (code) return code
    } catch {
      // Try the next provider.
    }
  }
  return ''
}

// Runs once on mount. `skipRef.current` can be set by the caller once the
// visitor picks a country manually, so a late response never overwrites them.
export function useDetectedCountry(onDetected, skipRef) {
  const callbackRef = useRef(onDetected)

  useEffect(() => {
    callbackRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    let cancelled = false
    detectCountryCode()
      .then((code) => {
        if (cancelled || !code || skipRef?.current || !knownCodes.has(code)) return
        callbackRef.current?.(code)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [skipRef])
}
