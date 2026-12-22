'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { adsConfig, adsAllowedForPro, adsenseScriptSrc, type AdPlacement } from '@/lib/ads.config'
import { isUserPro } from '@/lib/fridge-store'
import { cn } from '@/lib/utils'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

const PRO_EVENTS = ['storage', 'snapchef_pro_changed']

function subscribePro(onChange: () => void) {
  PRO_EVENTS.forEach((e) => window.addEventListener(e, onChange))
  return () => PRO_EVENTS.forEach((e) => window.removeEventListener(e, onChange))
}
// 'unknown' on the server and during hydration, so Pro users never get an ad flash.
const readPro = (): 'pro' | 'free' => (isUserPro() ? 'pro' : 'free')
const readProOnServer = (): 'unknown' => 'unknown'

interface AdSlotProps {
  placement: AdPlacement
  /** Space reserved before the ad loads, so the page does not jump. */
  minHeight?: number
  className?: string
}

/**
 * One responsive Google AdSense unit. Renders nothing at all when ads are off, the placement
 * has no ad unit id, or the visitor is a SnapChef Pro user.
 */
export function AdSlot({ placement, minHeight = 120, className }: AdSlotProps) {
  const slot = adsConfig.slots[placement]
  if (!adsConfig.enabled || !slot) return null
  return <ProGate slot={slot} minHeight={minHeight} className={className} />
}

function ProGate({ slot, minHeight, className }: { slot: string; minHeight: number; className?: string }) {
  const pro = useSyncExternalStore(subscribePro, readPro, readProOnServer)
  if (pro === 'unknown' || !adsAllowedForPro(pro === 'pro')) return null
  return <AdUnit slot={slot} minHeight={minHeight} className={className} />
}

function AdUnit({ slot, minHeight, className }: { slot: string; minHeight: number; className?: string }) {
  const insRef = useRef<HTMLModElement>(null)
  const pushed = useRef(false)

  useEffect(() => {
    const ins = insRef.current
    if (pushed.current || !ins || ins.getAttribute('data-adsbygoogle-status')) return
    pushed.current = true
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // Ad blockers and AdSense errors must never break the page.
    }
  }, [])

  return (
    <aside
      aria-label="Advertisement"
      className={cn(
        // .ad-slot (globals.css) collapses the box when Google has no ad to show.
        'ad-slot w-full rounded-3xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-sm',
        className
      )}
    >
      <Script
        id="adsbygoogle-js"
        src={adsenseScriptSrc(adsConfig.client)}
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
        Advertisement
      </p>
      <div style={{ minHeight }}>
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minHeight }}
          data-ad-client={adsConfig.client}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
          {...(adsConfig.testMode ? { 'data-adtest': 'on' } : {})}
        />
      </div>
    </aside>
  )
}
