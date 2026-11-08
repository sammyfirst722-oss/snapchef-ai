// One place for the public site address. Switching to a custom domain means setting
// NEXT_PUBLIC_SITE_URL in Vercel; no code edits and no scattered hardcoded URLs.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://snapchef-ai-eight.vercel.app').replace(/\/+$/, '')
export const SITE_HOST = new URL(SITE_URL).host
