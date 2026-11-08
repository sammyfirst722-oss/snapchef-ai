# SnapChef AI to 10/10 (updated 2026-11-08, Sammy approved everything in chat)
Branch: feat/snapchef-10of10 (4 commits on main = prod code). Run `C:\Users\sammy\go-live-snapchef-10of10.ps1` to deploy.

| # | Step | Status |
|---|------|--------|
| 1 | Analytics | LIVE (checked in browser: window.va present, production mode) |
| 2 | Nutrition honesty | Done in code (rough-estimate label) |
| 3 | Subdomain | DONE: CNAME snapchef added in Cloudflare (DNS only), HTTPS 200 on https://snapchef.lowkeyaitech.com, NEXT_PUBLIC_SITE_URL set in Vercel Production (takes effect on next prod deploy). Google TXT for domain property added; Sammy must click VERIFY in Search Console, then submit https://snapchef.lowkeyaitech.com/sitemap.xml after the deploy |
| 4 | Speed | LIVE: scan 3.8s (was 11s), first recipe 5.7s, 2 recipes 8.3s (was 13s) |
| 5 | CTR | LIVE: short titles confirmed on both addresses |
| 6 | Paid funnel test | Blocked: no Stripe TEST key in .env.local (existing key is not sk_test) |
| 7 | /recipes size | LIVE: 885 KB (was 2.7 MB) |
| 8 | Audit fixes live | Verified |
| 9 | Design refresh | Sammy needs to look: git checkout design/snapchef-refresh; npm run dev |
| 10 | Play listing | DONE and read back: stale "110+" fixed to "1,200+", grocery line added |
