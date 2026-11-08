import type { Metadata, Viewport } from 'next'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { SwRegister } from '@/components/sw-register'
import { EcosystemFooter } from '@/components/ecosystem-footer'
import { Analytics } from '@vercel/analytics/next'
import { SITE_URL } from '@/lib/site'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'SnapChef AI — Snap Your Fridge. Cook in 15 Mins.',
  description:
    'Turn whatever you have in your fridge into 15-minute gourmet meals. AI camera fridge scanner, 1,200+ easy recipes, and custom leftover chef.',
  keywords: ['cooking', 'recipes', 'fridge scanner', 'AI chef', 'leftover recipes', '15 min meals'],
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SnapChef AI',
  },
}

export const viewport: Viewport = {
  themeColor: '#052e16',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased font-sans flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <div className="flex-1 flex flex-col">
            {children}
          </div>
          <EcosystemFooter />
          <Toaster position="top-center" richColors closeButton />
          <SwRegister />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
