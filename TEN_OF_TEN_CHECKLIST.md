# SnapChef AI to 10/10 (started 2026-11-08)
Branch: feat/snapchef-10of10 (off feat/web-analytics, off main = prod code). Nothing here is deployed.

| # | Step | Status |
|---|------|--------|
| 1 | Analytics | Code done + committed (552e019). Deploy waits on Sammy yes |
| 2 | Nutrition honesty | Done in code: "rough estimate" label. JSON-LD has no nutrition (checked). Earlier "wrong data" was a misread of a Google snippet |
| 3 | Subdomain | Code done: lib/site.ts reads NEXT_PUBLIC_SITE_URL. DNS is on Cloudflare. Waits on Sammy yes (Vercel domain + Cloudflare record + env var) |
| 4 | Speed | Cause: primary models are FREE OpenRouter models (slow). Faster = paid gpt-4o-mini primary. Waits on Sammy yes (money) |
| 5 | CTR | Done in code: short titles, total time (prep+cook), clean 155-char descriptions |
| 6 | Paid funnel test | .env.local has no sk_test key. Needs a Stripe TEST key pasted by Sammy |
| 7 | Shrink /recipes | Done in code: slim list. Size measured after build |
| 8 | Audit fixes live | Verified live: crons 401, assetlinks has 2 keys, empty recipe request 400 |
| 9 | Design refresh | Not started: branch design/snapchef-refresh needs Sammy mockup look |
| 10 | Play listing | Not started: public listing needs Sammy yes |
