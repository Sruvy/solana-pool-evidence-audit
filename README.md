# Solana Pool Evidence Audit

A standalone Analytics-track research tool from LEROVA Labs. It asks whether two **exact** pools support a reported price difference, whether one large swap changes the answer, and when missing evidence means no comparison should be shown.

The default browser edition is a **working, offline synthetic demonstration**. All bundled sample markets, records, clocks and outcomes are fictional. The repo carries no provider dataset, API key, proprietary production code, account feature, executable quote or trading connection. The separate dated research exhibit is not included. Synthetic results never fall back into an archived view.

## Run locally

Requires Node.js 22+ and a modern browser. No npm install, credentials or network are needed.

    node --test test/*.test.mjs
    node build.mjs
    node preview.mjs

Open `http://127.0.0.1:4318/fixture/`. The built `dist/index.html` can also be opened directly. The local server is synthetic-only. Repeat the build in a different output directory and compare the two emitted files with SHA-256.

For an independent, authorized check on Solana indexed data, see [the local reproduction command](docs/REPRODUCE.md). It reads exactly two operator-chosen pools with the operator's own eligible key and sends normalized observations to the same range contract and calculator. It is explicit opt-in and never called by the UI, tests or build. The opt-in runner is contract-tested with synthetic provider-shaped inputs and replayed privately against checksummed archival captures. That replay did not make new API requests and does not establish current access.

1. **Finding.** Compare adjacent closed windows. The bars use one scale, and one minute selector reports both counts and direction. A larger gap does not imply better evidence.
2. **Reversal.** Inspect synchronized original count lanes. Omit the largest swap from A, B or both. The original value and verdict stay visible, with the derived result and retained-minute count separate.
3. **Withheld.** A nonterminal page has some observations but does not establish complete coverage. No gap, sensitivity, previous price or zero is substituted.
4. **Present.** Move manually between the three scenes. From a heading, use Left or Right, and Escape exits with focus restored. Timelines support Arrow, Home, End and touch. Motion follows the system reduced-motion setting. Both count lanes also have a text table.

## How the audit works

- Pool identity is **chain plus exact pool address**. The ordered base and quote mints, venue and decimals must also agree. A ticker is a label, not identity.
- A five-minute window includes its starting second and excludes its ending second. VWAP is summed quote divided by summed base, not the mean of individual prices.
- Signed gap in basis points is `10,000 × (B − A) / A`. Compare signs across the same shared nonempty minutes. Reporting directions carry no execution or investment claim.
- Omission removes the largest swap by base quantity in the selected pool, with a stable event ID as tie-breaker. It does not change the original window verdict or original counts. “Retained” describes coverage, not agreement.
- Counts, transaction identity and whole atoms are checked before computation. The dated audit retains and counts provider-flagged trades, matching the archived acquisition settings. A repeated or nonterminal cursor, unsupported atom precision or mismatched identity refuses evidence. Provider indexing does not establish independent chain completeness or finality.

The synthetic data is authored from code in `src/fixture-exhibit.mjs`. `src/calculation.mjs` uses exact integer/rational math. `src/range-contract.mjs` describes ingestion validation without performing transport. `src/exhibit.mjs` renders a bounded presentation projection, not raw records. See [method](docs/METHOD.md) and [data boundary](docs/DATA-BOUNDARY.md).

## How CoinGecko API and Solana are used

The research workflow compares exact Solana pool identities and ordered SPL token mints. The authorized local reader uses the CoinGecko Onchain API to bind pool identity and token decimals, then read bounded indexed trades with explicit cursor termination. Those records drive the window VWAP comparison, minute agreement and largest-swap omission. They do not establish independent Solana finality. Neither a Solana wallet nor trading is involved. [Pool metadata endpoint](https://docs.coingecko.com/reference/pool-address) · [Trade range endpoint](https://docs.coingecko.com/reference/pool-trades-contract-address-range)

The opt-in terminal view credits [CoinGecko API](https://www.coingecko.com/en/api) and [GeckoTerminal](https://www.geckoterminal.com/). The fixture UI says that it is synthetic and contains no provider output.

## What was built from December 1 onward

The competition entry is this standalone evidence audit, separate from LEROVA's existing production app. It turns the exact-pool match, minute agreement, omission and refusal method into a working research exhibit and reproducible local tool. The two included previews are screenshots of the fictional edition, not dated research claims.

- [Fixture finding screenshot](docs/screenshots/fixture-finding.png)
- [Fixture mobile inspector screenshot](docs/screenshots/fixture-inspector-mobile.png)

## Separate, dated exhibit

The generic, deny-by-default handler and signed policy parser are supplied for source review. They contain no real evidence or active release policy. `node preview.mjs` cannot serve the real exhibit. Read [the operating contract](docs/RELEASE-BOUNDARY.md) before considering a different origin. The default response for each protected URL is HTTP 410.

This local source candidate grants no right to redistribute third-party data or LEROVA brand materials. No repository has been published.
