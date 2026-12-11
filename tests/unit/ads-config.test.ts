import { describe, it, expect } from 'vitest'
import {
  ADSENSE_PLACEHOLDER_CLIENT,
  adsAllowedForPro,
  adsTxtBody,
  adsenseScriptSrc,
  resolveAdsConfig,
} from '@/lib/ads.config'

const REAL = 'ca-pub-1234567890123456'

describe('Google AdSense config', () => {
  it('is off by default with no env', () => {
    const cfg = resolveAdsConfig({})
    expect(cfg.enabled).toBe(false)
    expect(cfg.client).toBe(ADSENSE_PLACEHOLDER_CLIENT)
    expect(cfg.testMode).toBe(false)
    expect(cfg.slots).toEqual({ recipeDetail: null, recipesInFeed: null })
  })

  it('stays off when the flag is true but the client id is missing or the placeholder', () => {
    expect(resolveAdsConfig({ NEXT_PUBLIC_ADSENSE_ENABLED: 'true' }).enabled).toBe(false)
    expect(
      resolveAdsConfig({ NEXT_PUBLIC_ADSENSE_ENABLED: 'true', NEXT_PUBLIC_ADSENSE_CLIENT: ADSENSE_PLACEHOLDER_CLIENT })
        .enabled
    ).toBe(false)
    expect(
      resolveAdsConfig({ NEXT_PUBLIC_ADSENSE_ENABLED: 'true', NEXT_PUBLIC_ADSENSE_CLIENT: 'pub-1234567890123456' }).enabled
    ).toBe(false)
  })

  it('stays off when a real client id is set but the flag is not exactly "true"', () => {
    for (const flag of [undefined, '', 'false', '1', 'TRUE', 'yes']) {
      expect(resolveAdsConfig({ NEXT_PUBLIC_ADSENSE_ENABLED: flag, NEXT_PUBLIC_ADSENSE_CLIENT: REAL }).enabled).toBe(false)
    }
  })

  it('turns on only with flag "true" AND a real client id', () => {
    const cfg = resolveAdsConfig({
      NEXT_PUBLIC_ADSENSE_ENABLED: 'true',
      NEXT_PUBLIC_ADSENSE_CLIENT: ` ${REAL} `,
      NEXT_PUBLIC_ADSENSE_TEST_MODE: 'true',
      NEXT_PUBLIC_ADSENSE_SLOT_RECIPE_DETAIL: '1111111111',
      NEXT_PUBLIC_ADSENSE_SLOT_RECIPES_LIST: 'XXXXXXXXXX',
    })
    expect(cfg.enabled).toBe(true)
    expect(cfg.client).toBe(REAL)
    expect(cfg.testMode).toBe(true)
    expect(cfg.slots).toEqual({ recipeDetail: '1111111111', recipesInFeed: null })
  })

  it('builds the script URL and ads.txt line from the client id only', () => {
    expect(adsenseScriptSrc(REAL)).toBe(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456'
    )
    expect(adsTxtBody({ NEXT_PUBLIC_ADSENSE_CLIENT: REAL })).toBe(
      'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n'
    )
    expect(adsTxtBody({})).toBeNull()
    expect(adsTxtBody({ NEXT_PUBLIC_ADSENSE_CLIENT: ADSENSE_PLACEHOLDER_CLIENT })).toBeNull()
  })

  it('never allows ads for SnapChef Pro users', () => {
    expect(adsAllowedForPro(true)).toBe(false)
    expect(adsAllowedForPro(false)).toBe(true)
  })
})
