# Relay · Service overview

Run `node server.mjs` with Node.js 22 or newer. Open http://127.0.0.1:3000. No install or credentials required.

Run `node --test` to check cleanup, weighted error rates and trend detection.

## Morning check

Start with search. Its error rate climbed from 0.84% on October 17–23 to 2.70% on October 24–30. Select **View service** to inspect daily rates. The service and inclusive date filters also apply to CSV exports. Search narrows the table only.

The alert compares the two most recent equal windows of up to seven days within the selection. It skips incomplete windows and highlights the largest increase of at least 0.25 percentage points. This threshold is a heuristic. With more time I'd set thresholds with the operations lead for each service.

## Data decisions

`GET /api/usage` returns cleaned rows and a list of notes. The local server and Vercel function use the same payload. The browser filters the small dataset locally. The input stays unchanged.

- Count the identical October 12 payments-api record once.
- On October 19, Payments-API conflicts with payments-api in the same region. Keep the canonical lowercase entry. Leave web-gateway missing that day. The source cannot confirm a reassignment.
- Exclude the negative October 9 search cost pending confirmation of a possible credit. Sum known costs in cents. The partial total is $16,713.25 across 238 of 240 expected service-days.
- Keep both rows missing latency. Show the last selected day's p95 or a dash. Daily percentiles cannot reconstruct a combined p95.
- Divide total errors by total requests. The 239 retained rows contain 167,518 errors across 44,229,319 requests.

Built with Codex using Node.js, browser modules and SVG.
