import { adsTxtBody } from '@/lib/ads.config'

// Serves /ads.txt from NEXT_PUBLIC_ADSENSE_CLIENT. Answers 404 while no real publisher id is set,
// so no fake id is ever published.
export function GET() {
  const body = adsTxtBody({ NEXT_PUBLIC_ADSENSE_CLIENT: process.env.NEXT_PUBLIC_ADSENSE_CLIENT })
  if (!body) return new Response('Not found\n', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
