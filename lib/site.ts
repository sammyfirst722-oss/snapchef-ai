// One place for the public site address. Switching to a custom domain means setting
// NEXT_PUBLIC_SITE_URL in Vercel; no code edits and no scattered hardcoded URLs.
const raw = (process.env.NEXT_PUBLIC_SITE_URL || 'https://snapchef-ai-eight.vercel.app').trim()
// A missing https:// would crash every page at boot, so add it when it is left off.
export const SITE_URL = (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, '')
export const SITE_HOST = new URL(SITE_URL).host
