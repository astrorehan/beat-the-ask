# What the record proves

**One guest walked away. Another paid 10 fewer credits. Both can play the duet.** The public example is a scripted performance on Solana devnet and MagicBlock Asia. The store uses test credits. The local recordings exercise the same rules with independent keys and mints. No human playtest results are claimed.

## Start with the sound

Extract **Beat-the-Ask.zip** and open **index.html**. Select **Hear 96 → 86 cr**. The buyer plays grand piano. At four seconds, the first player's guitar enters. Choose **Players only** to mute the band and market melody. Toggle the guitar at the same beat. The 96-credit price answers “what if the buyer had played alone?” The buyer paid 86 on devnet. The same token later sold for 120 with both performances intact. Open **Full song · 2:08** and jump to **1:36 Duet** to hear both parts in the finished track.

Choose **Inspect tap** to open the longest confirmation directly, or **Verify on Solana** to explore the full recording. The 64 bars under the signature count come from the signed tap receipts. Select **Inspect slowest** for the helper's K on beat 22. The key reached the operator 15 ms late after adjustment and scored 2/2. The operator then measured 308.78 ms through the rollup response. The two intervals answer different questions. Open the [record delegation](DEVNET.md#what-landed-on-solana) and the settlement links for the base-layer history.

## Reproduce the numbers

Run these commands inside the extracted source distribution with Node.js 22.18+ and npm. After installation the first two checks work offline. The last check reads public RPCs. None signs or broadcasts a transaction.

```sh
npm ci
npm run evidence
npm run --silent evidence -- --json > evidence.json
npm run devnet:verify
```

[The report](../scripts/evidence.mjs) checks the fixture identities and rejects reused mints or tap transaction IDs across the six original duets. It verifies the guest signatures, recomputes the notes and offers, checks the validator commits and runs the bundled program against the recorded snapshots in MagicSVM. Each row contains 32 signed attempts by the helper and 32 by the buyer, including wrong keys.

| Independent duet | Taps | Median ms | p95 ms | Worst ms | Paid in test credits |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Public devnet, Asia](../assets/devnet-proof.json) | 64 | 36.93 | 99.16 | 308.78 | 86 |
| [Local, first take](../assets/late-note.json) | 64 | 52.17 | 113.62 | 153.92 | 86.25 |
| [Local, final take](../assets/afterglow.json) | 64 | 21.72 | 74.77 | 153.27 | 86 |
| [Local, two browser guests](../assets/duet-verifikasi.json) | 64 | 10.72 | 25.15 | 34.21 | 86 |
| [Local, lost reply](../assets/confirmed-sale.json) | 64 | 28.01 | 71.14 | 119.34 | 86.69 |
| [Local, later transferred](../assets/ownership.json) | 64 | 9.95 | 32.89 | 39.76 | 86 |

**Scope of the measurement.** Each value measures operator signing through the confirmed rollup RPC response. The player's network, audio output and Solana finality are outside that interval. The operator records the duration. A validator signature cannot certify this stopwatch. The [statistics](../shared/metrics.js) average the two middle samples, use nearest rank for p95 and report the maximum. Times are rounded to hundredths of a millisecond. These are six individual runs under different conditions. Only the first used a public network.

All 64 devnet tap responses came back within one 500 ms beat. Those 64 tap receipts report zero lamports in network fees. Deployment, funding, delegation, rent and base transactions are separate. [The public check](DEVNET.md) checks 14 finalized Solana transactions and 77 finalized rollup transactions through the resale. The initial run covered seven and 72 respectively. Network history may expire.

Each duet has three receipts, 158 signature checks and 72 transactions replayed by the verifier. Across the six, that is **384 distinct taps, 948 signature checks and 432 replayed transactions**. Some setup signatures are checked in more than one receipt. Replay counts describe work in the verifier. They do not count unique public transactions. Two later transfers and the fresh pressing are counted separately below.

## Where the 86 credits went

The seller listed Afterglow at 128 with a floor of 64. The helper earned 40/64, giving a personal offer of 88. They passed 20 credits of savings forward. The buyer's 32/64 removes half of the remaining 44-credit spread, leaving **86**. Without that pass, the same score removes half of 64 and costs **96**. The helper earns one tenth of the extra 10 saved.

| Account | Before | After | Change |
| --- | ---: | ---: | ---: |
| Buyer | 384 | 298 | −86 |
| Seller | 100 | 185 | +85 |
| Helper | 384 | 385 | +1 |
| **Total credits** | **868** | **868** | **0** |

[The sale checker](../web/sale-audit.js) reconciles the balances and the deposited amount. The buyer holds the record claim. A single SPL unit stays in program escrow. The buyer can keep the recording, and the helper can also keep a listening copy.

**Change one grade.** Run `npm run compare`. The two local sessions have the same prices, listing and 64 key choices. Timings vary, but only the helper's K at beat 16 changes grade, from 166 ms late to 45 ms early. The buyer scores 32 both times and pays 86.25 then 86. Try **Play one note** to hear why. Practice cannot change either receipt.

## Follow one token through two sales

In the demo, open **Both keep the song. Who owns the record?** or navigate to [the transfer](http://127.0.0.1:4173/demo/#ownership) on a mounted installation. Step through the public devnet transactions. Each step links to Solana Explorer. Choose **Listen after resale** to open the saved edition. Its duet still belongs to the earlier 86-credit performance. The later direct purchase cost 120 and added no notes.

| Devnet base slot | Local base slot | Action | Unit in escrow | Buyer wallet | Helper wallet | Store owner |
| ---: | ---: | --- | ---: | ---: | ---: | --- |
| 534,760,220 | 216 | Buy for 86 | 1 | 0 | 0 | Buyer |
| 535,069,290 | 220 | Withdraw | 0 | 1 | 0 | Outside store |
| 535,069,294 | 220 | Send | 0 | 0 | 1 | Outside store |
| 535,069,298 | 221 | Return | 1 | 0 | 0 | Helper |
| 535,069,354 | 225 | List for 120 | 1 | 0 | 0 | Helper |
| 535,069,360 | 226 | Buy back for 120 | 1 | 0 | 0 | Buyer |

Run `npm run inspect -- assets/devnet-ownership.json` for [the public mint](DEVNET.md#same-mint-second-sale). The independent two-validator trial uses a different mint and slot clock. Run `npm run inspect -- assets/ownership.json` for that trial. [The verifier](../scripts/custody.mjs) replays the first three receipts and the five subsequent actions. Each continuation adds **41 signature checks and 10 SBF replay transactions** for a total of 199 checks and 82 replays per full path. Consecutive market and record bytes must join. Token movements must carry the same mint, account owners and quantities. The mint has zero decimals, supply one, and no mint or freeze authority. The program's record owner is authoritative in escrow. Outside escrow, the token account identifies the holder.

The original lead and backing notes stay identical. Within each run the exported 16-second Side B MIDI is identical at every step. The devnet digest is `e89c31bbee8607c3f57dd0f66a18b1b93d3b1682da7dad476aff9b06e2591766`. The local SHA-256 is `3efca70cc02708036bc2ed51210c59f7fc8cd1455986e6ec09fd04b874f6706b`. This compares notes and timing with the bundled MIDI writer. It says nothing about a recording's copyright or the sound of an external instrument.

For a new run, use `BTA_CUSTODY_FILE=trial.json npm run test:validator` on [Linux x86-64](RUNNING.md#rehearse-with-two-validators). The test reads the base accounts at each stage, checks that the previous holder cannot return the token after sending it, and exercises credit withdrawal and deposit. Use a new path, then run `npm run inspect -- trial.json STORE_PUBLIC_KEY` with the public operator key printed by the test. A new mint, timings, slots and MIDI digest are expected.

## Failure drills on 20 December 2026

These are deliberate local interruptions. The scripts use working connections and drop specific traffic. The included receipts establish the resulting state. They cannot attest that a connection was cut. Times below are observations on the test host. Repeat with the commands to measure another machine.

### The purchase succeeded and its reply disappeared

`npm run test:lost-sale` runs two browser guests, a local Solana validator and a MagicBlock Ephemeral Validator. The test cuts the socket after a purchase commits, before the browser receives the HTTP response. In each completed run Chromium retried the same HTTP request once. The used proposal returned 409. The application retrieved state and verified the exact signed approval, including the memo and the buyer's signature. Each run produced **one successful submission and one charge**. No second signature was requested.

| Completed run | Points, helper + buyer | Paid | Click to verified purchase |
| --- | ---: | ---: | ---: |
| [Saved recording](../assets/confirmed-sale.json) | 40 + 31 | 86.69 | 982 ms |
| Repeat | 40 + 32 | 86 | 954 ms |
| Repeat | 39 + 32 | 86.25 | 1,233 ms |
| Repeat with the helper receipt open | 40 + 31 | 86.69 | 1,519 ms |

The median was **1,107.5 ms** and the maximum **1,519 ms**. A separate invocation was interrupted by the host before a result and is excluded. This measurement includes browser work, the local commit and recovery. It is different from a single tap's rollup time.

`npm run test:recovery` also cuts a request before it reaches the store, checks rejection of unrelated receipts and exercises a persistent MagicSVM shop. In the [network test](../tests/network.mjs), 100 ms delay each way accompanies a lost reply on beat 13, a dropped attempt on beat 22, a reply to beat 30 arriving after 31, and a dropped purchase reply. The recorded run had 31 accepted taps, 30 tap replies and one debit after a cold restart. The clock and timing windows still apply. An overloaded machine can reject additional late taps.

### The price feed stopped after 32 quotes

On a read-only subscription to MagicBlock Asia we deliberately closed the socket after a complete tape. The server rejected a new live press. An additional test exposed a gap between approval and submission. A press signed moments earlier could still use the last quotes. The shop now rechecks freshness and duplicate use **after signature verification and before mint preparation**. A pause in the feed also disables the action in the studio. The editor preserves the draft and lets the player choose the archive.

[Daybreak](../assets/daybreak.json) uses the first 32 fresh SOL/USD readings after the initial cut, from 00:24:43.550 to 00:24:59.000 UTC. The observed range was **$60.01085343 to $60.02025667**. Less than one cent still produced a playable pattern. Open **Beat-the-Ask-Daybreak.html** and expand **Why this key?**. Within each group of eight, prices rank low to high into four pairs. Ties and swaps across groups are explained at each affected beat.

After the fix, `npm run test:feed-break` was repeated three times. All three blocked both requests, discarded the old tape and resumed at 1/32. The table uses the time at which each new tape was complete.

| Last quote UTC | Gap in source timestamps | Next frame processed | New 32-quote tape ready |
| --- | ---: | ---: | ---: |
| 01:09:03.000 | 1,100 ms | 1,128 ms | 16,510 ms |
| 01:21:13.000 | 1,300 ms | 1,313 ms | 16,502 ms |
| 01:40:11.500 | 1,100 ms | 1,102 ms | 16,499 ms |

Median time to the first processed frame was **1,128 ms**, worst **1,313 ms**. Median refill time was **16,502 ms**, worst **16,510 ms**. `npm run test:live` exercises the uninterrupted path. Both scripts press in a disposable local MagicSVM instance. Neither publishes a sale. The Daybreak receipt contributes eight separate signature checks and zero trades.

## Test boundaries

- [Real-time duet](../tests/game.browser.mjs) uses keyboard and touch events on the host clock. During one busy local Chromium run the touch score fell outside the expected 28–32 point range. A repeat accepted all 64 inputs and scored 40 + 32 with unchanged timing rules. The test reports quantized offsets for intended hits. A confirmed tap can still be late, and a device under load can change the offer.
- [Mobile browser checks](../tests/engines.mjs) use a 390 × 844 touch viewport. On a shared host, WebKit registered 11 of 18 intended taps in one run and all 18 on a repeat. Firefox registered all 18. These runs establish browser behavior under test conditions. Physical phone latency and unassisted human performance remain unmeasured.
- [One More Beat](../tests/coach.test.mjs) checks all 4,225 score pairs at the Afterglow terms, including perfect scores. A separate zero-hit test keeps the helper on the same instrument in both excerpts.
- [Record history](../tests/lineage.test.mjs) follows signed changes after a restart and 65 additional rounds. The [two-validator check](../tests/validator.mjs) follows two pages of receipts across a wallet transfer, redelegation and resale. It reconstructs both parts of the first purchase.

- [Quote enumeration](../tests/quotes.test.mjs) compares the client calculation to an independent remaining-balance calculation. There are 998 possible whole-credit gaps, 65 scores per player and two helper eligibility states. That gives 8,433,100 cases at a representative floor. Eight selected edge sales also run through the compiled program. Exhaustive coverage applies to those dimensions. Transaction sequences are sampled.
- [Chart tests](../tests/custom-cut.test.mjs) exercise 1,200 deterministic price series including ties and repeated keys. The Rust tests also cover 4,216,550 gap and score combinations and the timing window.
- `npm run bench:inputs` signs 256 local attempts in advance and processes eight per logical beat. All 256 survived restart. One run measured 15.08 ms median and 26.15 ms maximum per input, or 123.58 ms median and 151.46 ms maximum per eight. This uses a simulated clock, local execution and disk. It excludes network transport and does not measure concurrent users.

## Why this split

An offline arcade is enough for practice. Players can edit those unsigned scores, so they can never spend credits. Posting only the final score would leave another listener without the signed attempts needed to replay a particular discount. Sending every attempt separately to the base layer would put each beat on the base network path. We did not benchmark that alternative. The delegated program grades each signed attempt during the round and commits the record and market together when a purchase settles.

The operator supplies times, availability and starting accounts. It can delay or suppress an input. A script can play perfectly. Guests can create new keys. Historical receipts cannot establish current ownership, the authenticity of an upstream price service or the conduct of a human. The test identities and local credits have no mainnet value. See [protocol and trust boundaries](PROTOCOL.md#boundaries-of-this-prototype) and [public verification](DEVNET.md).
