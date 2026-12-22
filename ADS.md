# Google AdSense (switched OFF by default)

Ads are built in but do nothing until you turn them on. While off, no ad script loads, no ad box renders, `/ads.txt` answers 404, and the privacy policy has no advertising section.

**SnapChef Pro users never see ads.** Pro status is stored on the device (`lib/fridge-store.ts`), so the ad box only appears after the page loads and confirms the visitor is not Pro. Pro users never get even a flash of an ad.

## Where ads appear

| Placement id | Page | Spot | Env var for its ad unit id |
|---|---|---|---|
| `recipeDetail` | `/recipe/[id]` | Bottom of the page, after "Related Ingredient Collections" | `NEXT_PUBLIC_ADSENSE_SLOT_RECIPE_DETAIL` |
| `recipesInFeed` | `/recipes` | One full-width ad after the 6th recipe card on each page of results | `NEXT_PUBLIC_ADSENSE_SLOT_RECIPES_LIST` |

Never on: the fridge scanner / home screen, cook mode, Pro upgrade or checkout, privacy/terms/account deletion. No popups, no ads next to the "Scan My Fridge" buttons.

All ad ids live in one file: `lib/ads.config.ts`. The ad box is `components/ads/AdSlot.tsx`.

## Turn ads on (checklist)

1. **AdSense account:** sign in to AdSense, add the site, and get approved. Copy your publisher id (looks like `ca-pub-1234567890123456`).
2. **Ad units:** in AdSense > Ads > By ad unit, create one **Display ad, Responsive** for each placement above. Copy each 10-digit ad unit id.
3. **Consent (EEA/UK/Switzerland):** in AdSense > Privacy & messaging, create and publish a **European regulations** message (Google's own consent banner). The privacy policy text promises this. Optionally add the **US state regulations** message too.
4. **Do NOT turn on Auto ads** for this site. Auto ads ignore the Pro check and could land on the scanner and cook mode.
5. **Vercel env vars** (Project > Settings > Environment Variables, Production):
   - `NEXT_PUBLIC_ADSENSE_CLIENT` = your `ca-pub-...` id
   - `NEXT_PUBLIC_ADSENSE_SLOT_RECIPE_DETAIL` = ad unit id
   - `NEXT_PUBLIC_ADSENSE_SLOT_RECIPES_LIST` = ad unit id
   - `NEXT_PUBLIC_ADSENSE_ENABLED` = `true`
   - Optional while testing: `NEXT_PUBLIC_ADSENSE_TEST_MODE` = `true` (adds `data-adtest="on"`; remove for real earnings)
6. **Redeploy.** `NEXT_PUBLIC_*` values are baked in at build time.
7. **Privacy policy:** once ads are on, `/privacy` automatically shows "5. Advertising" and lists Google AdSense under third-party services. Update `UPDATED` in `app/privacy/page.tsx` in the same release.
8. **Google Play:** in Play Console > App content > Ads, change the answer to **"Yes, my app contains ads"** before the next release. The Android app is a Trusted Web Activity, which Google lists as a supported way to show AdSense ads.

You can set `NEXT_PUBLIC_ADSENSE_CLIENT` alone first: `/ads.txt` then goes live (needed for AdSense site approval) while ads stay off.

## ads.txt

`app/ads.txt/route.ts` serves `google.com, pub-…, DIRECT, f08c47fec0942fa0` built from `NEXT_PUBLIC_ADSENSE_CLIENT`, and 404 when it is unset. No publisher id is committed to the repo.

Note: Google reads ads.txt from the **root domain** of the site you register in AdSense. If the site moves to a subdomain of a domain you own, put the same line at that domain's root too.

## Turn ads off

Set `NEXT_PUBLIC_ADSENSE_ENABLED` to `false` (or delete it) and redeploy.
