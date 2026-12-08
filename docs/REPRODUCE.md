# Run the same audit locally

**Release candidate.** The default application is a working no-network fixture viewer. It and the calculator run on Node 22+ with no install step. The opt-in path is a separate local terminal tool, not a hosted judge app, credential proxy, or public endpoint.

## 1. Reproduce with no key

```sh
node --test test/*.test.mjs
node build.mjs
node preview.mjs
```

Open `http://127.0.0.1:4318/fixture/`. Select an original minute, omit a largest swap in each pool, and open Withheld. The panels change in the running app, not in a static mock. No external requests are needed. The tests also pass provider-shaped synthetic responses through the new transport boundary and the original range validator/calculation. The candidate was also privately replayed on checksummed archival captures using the same query contract, without network access. No real records are distributed here and this is not a newly observed API result.

## 2. Independently reproduce on eligible CoinGecko-indexed Solana data

Only do this if you already have authorization and eligible CoinGecko Pro API access to the absolute pool-trade range endpoint. Do not sign up, buy a plan or borrow the entrant's complimentary key for this checklist. Keep provider evidence local to your approved use; do not include the output in a submission or a shared recording unless separately permitted.

1. Copy [audit-input.example.json](audit-input.example.json) to a private local file. Enter two distinct exact Solana pool addresses, the same **ordered** base and quote token mints for both pools, and each venue's exact provider DEX ID. Enter a UTC window that closed at least five minutes ago aligned to a five-minute boundary, with a five-minute difference between the ISO `start` and `end`, e.g. `YYYY-MM-DDTHH:MM:00Z` at `:00`, `:05`, and so on. The input carries no preset dataset, provider credentials or discovery requests.
2. In an interactive local terminal, load your own key into the environment without putting it on a command line or in the repository. On zsh or Bash, the following does not echo the text you enter.

   ```sh
   read -rs COINGECKO_API_KEY
   export COINGECKO_API_KEY
   node audit-local.mjs --permit-provider-read /path/to/audit-input.json
   unset COINGECKO_API_KEY
   ```

3. The command permits up to 12 GETs on CoinGecko's fixed HTTPS host, without retries or forwarding to another host. It binds the pool and mint metadata first. It requests inclusive start through inclusive end minus one second, with provider-flagged trades included and counted. It follows at most five pages per pool and requires an explicit terminal cursor. Every returned time must be inside the analytical half-open window. Out-of-window rows, identity errors, coverage or precision faults withhold the comparison. Transaction ID and block number are checked before duplicate trade IDs are collapsed. The same calculation handles the original window and all three omission variants. No fallback values, raw data dumps, report downloads, files, or browser credentials are produced by the command. Output is restricted to an interactive local terminal and credits both providers. [Metadata contract](https://docs.coingecko.com/reference/pool-address) · [Absolute trade-range contract](https://docs.coingecko.com/reference/pool-trades-contract-address-range)

If access is missing or the comparison is withheld, report the actual limitation. A pass on a fixture is not an API entitlement or a guarantee of current responses. The owner or reviewer must separately verify the exact eligible endpoint and scope before using the provider path as submitted proof.
