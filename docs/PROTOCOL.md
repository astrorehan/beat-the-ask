# How a performance becomes property

A record has a fixed 32-price melody, a replaceable arrangement, an owner and at most one active play session. While a record is in the store, the owner named by the program has the right to withdraw its single SPL token. Listening copies are portable. They carry the composition and signed history without conveying that right.

## State and authority

The program ID is `5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP`. The [Anchor account contexts](../program/src/contexts.rs) and [instruction builder](../server/instructions.mjs) define the same account order. All addresses are derived under this program except token accounts.

| Address | Holds | When delegated |
| --- | --- | --- |
| `["market", operator]` | Up to 128 members, balances, session locks, audit counters, live quotes and used archive cuts | While the market runs |
| `["vault", market]` | Test lamports that back store credits | Stays on the base layer |
| `["record", mint]` | Pressing, ownership, price terms, active run, best assist, two saved takes and the latest sale | While the record trades |
| Associated token account of the record PDA | The single SPL unit in custody | Stays on the base layer |
| Associated token account of a guest | The SPL unit after withdrawal | Stays on the base layer |

[Creation and withdrawal checks](../program/src/custody.rs) require a supply of one, zero decimals and no remaining mint or freeze authority. The program verifies custody before accepting a new record. A trade changes the owner's claim on the escrowed unit. A withdrawal releases the account and moves the token through the SPL Token program. The holder can send it to another guest. A return requires that holder's token and signature. The market cannot trade a withdrawn record.

A credit has 100 integer units. Each unit corresponds to 100 test lamports. A guest can join once per key for 384 credits from the shop's allocation. Base-layer deposit and withdrawal use a per-player nonce. No sign-up charge, lost stake or random payout is involved.

## The source of the score

1. **Observe.** The [reader](../server/feeds.mjs) subscribes to BTC/USD, ETH/USD and SOL/USD on the [MagicBlock oracle](https://docs.magicblock.gg/pages/tools/oracle/implementation). It accepts a group only when all three accounts share a publication timestamp. The default local shop copies the external account bytes into its test runtime. A browser cannot submit a price series.
2. **Sample.** [The program](../program/src/oracle.rs) checks the account owner, expected keys, embedded feed identity, time, prices and sequence. It samples across 500 ms buckets and resets a series after a gap over 800 ms. The recording keeps the actual timestamps while playback quantizes 32 observations to 16 seconds. During an outage the user can choose from 60 [archived cuts](../assets/recordings.json). Their program-pinned hashes identify exact fixtures. They are not fresh oracle attestations.
3. **Compose.** For each group of eight, [the chart function](../program/src/rhythm.rs) orders quotes by value with a deterministic tie break. Adjacent ranks form four lanes with two notes each. Boundary swaps limit repeating notes. This is a rank mapping within phrases, so a flat market is playable. [The score](../audio/score.js) voices the lanes over a chord progression. The four shapes always match the same keys.
4. **Arrange.** Successful inputs retain their timing in two-millisecond steps. The lead response normally lands 250 ms after the market note. The backing response lands 375 ms after it. A fraction of each performer's timing deviation survives in the arrangement. The [audio renderer](../audio/studio.js) combines these events at 48 kHz with the bundled instruments, eight produced arrangements and three sampled styles for new pressings. Chain state contains the score. The audio assets, playback software and artwork remain outside the program.

The [browser](../web/market.js) exposes each eight-note ranking, tie and swap in **Why this key?**. The [shop](../server/shop.mjs) checks its live flag, 2,400 ms freshness limit and per-market last press at proposal time and again after signature validation. The [feed reader](../server/feeds.mjs) discards incomplete groups at disconnect. A live signature selects a market and pressing terms. The program freezes the latest valid 32 values at execution, so the result can differ from a preview. [The live interruption drill](EVIDENCE.md#the-price-feed-stopped-after-32-quotes) exercises the case where the input stops between approval and execution.

### Shared SOL pressing

The live strip calls [openSession](../server/session.mjs) in Instant Play. This is a local house pressing with a 128 credit ask and a 64 credit floor. Its three-minute admission window starts on the first request for a fresh tape. Concurrent requests reuse the same mint. A stale request cannot silently press the next tape. An outage stops creation while the already pressed chart stays playable.

The store counts completed turns with a confirmed attempt and a start before the cutoff, including a turn that finishes during the decision window after the cutoff. The lowest three distinct guest offers link to signed finish or buy receipts. Each includes eligible savings from earlier players. The server maintains this ranking locally. The program enforces the edition, prices and ownership. A later sale or transfer cannot change the original standings.

## A play session

- **Reserve.** The guest signs a proposal after [checking its instructions](../shared/consent.js). The operator sponsors the legacy Solana transaction. The program locks the listed record and guest, increments its revision and starts a 2.5-second count-in. An untouched reservation expires six seconds after reservation. A run with input lasts through the song and a 40-second decision window.
- **Strike.** The guest signs a compact intent for the program, record, revision, start time, input index and lane. The operator supplies arrival time in its own signed transaction. The Ed25519 precompile must precede `tap` with the exact message and layout. The program checks the run, version and attempt bitmap. Each note can score once. Correct within ±90 ms earns two points. Correct within ±180 ms earns one. Other accepted attempts earn zero.
- **Quote.** The program subtracts a fixed lag allowance capped at 135 ms, established at the start. It checks operator time against the cluster clock to within one whole second. [The browser](../web/game.js) lights a pressed key immediately and uses confirmed program state for the scored price. A 16-second track always has 32 notes and a maximum of 64 points.
- **Finish.** A player can leave for free, pass a strictly stronger performance, or buy for exactly the quoted amount. An owner can overdub an unlisted copy. A timed-out session cannot force a purchase. Spectators can hear the track and watch the current offer change through a server-sent event stream.

The signing key is an Ed25519 guest identity saved as a non-exportable browser key when supported. Browser profiles have distinct keys. Clearing site data can lose a guest's access. The operator can choose when and whether to forward requests. The bounded timing check does not eliminate that trust or prevent bots.

## Who gets paid

All prices below use integer hundredths of a credit, with floor division. Let `A` be the ask, `M` the minimum, `H` the current assist's score and `P` the buyer's score.

```text
public    = A - floor((A - M) * H / 128)
paid      = public - floor((public - M) * P / 64)
solo      = A - floor((A - M) * P / 64)
helper    = floor((solo - paid) / 10)
seller    = paid - helper
```

The helper amount is zero for no assist, self-assistance or assistance by the seller. The ask and minimum are whole credits. The ask must exceed the minimum by at least two credits. An unlisted record has both fields at zero.

The seller's guarantee follows from the same integer arithmetic. Set `d = public - M` and `k = 64 - P`. The gap remaining after the purchase is `ceil(d × k / 64)`. At most half of the initial gap can be shared, so `A - M ≤ 2d`. The solo gap is at most twice the paid gap. The extra saving is therefore at most the paid gap and the helper receives at most a tenth of it. The seller receives at least `M` even after rounding.

[The buy instruction](../program/src/state.rs) rechecks the exact quote, owner, reservation, revision and balance. The buyer debit, credits to seller and eligible helper, ownership, sale terms and arrangement change atomically. Side A survives. A played purchase gives the lead to the buyer and the reply to a distinct player if available. A straight purchase can preserve an existing mix. Subsequent owners can change the arrangement.

At purchase, the [event log](../server/ledger.mjs) records which receipts defined the arrangement. While the sale is among the shop’s last 64 actions, a helper can open **Sales you helped** and a buyer who recorded the duet can open **Duets you bought**. [The player](../web/edition.js) retrieves the linked receipts and reconstructs the record at the purchase from their signed snapshots. It checks the buyer, sale and identity of the mint against the current room. A later remix or resale can change today's record without changing the downloaded copy. Both guests can listen to the original and export it. Only the owner can withdraw the token.

### The history of one pressing

The [market floor](../web/floor.js) reads the existing state and tap event stream. A live player means a distinct guest key with a current reservation. A tap enters the count only when the program accepts its signed attempt. The offer reflects that player's current score. Passing is a separate signed action. The panel stops showing live rounds while disconnected. It has no synthetic crowd or practice events.

The recent feed is capped at 64 entries. [The shop](../server/lineage.mjs) also keeps one head per mint. Each new press, pass, saved take, purchase, listing or custody change links to the previous significant receipt and its voice references under the store seal. Cancelled rounds do not enter this list. **Record story** [checks six receipts per page](../web/lineage.js) against the operator, program build and mint, then checks the source signatures again before playing a historical arrangement. A sale, gift or wallet transfer counts as a change of holder. Withdrawing and depositing alone do not. A separate count covers only wallet-to-wallet transfers.

The first pointer and receipt availability depend on the shop. Earlier changes on pre-upgrade ledgers can be missing. A notice uses the most recent qualifying sale in the feed and its acknowledgement is local to the browser and guest. Store seals and guest signatures can be inspected independently. The local shop's history does not prove current devnet ownership.

## A missing purchase response

A browser can resend the same bytes if a connection closes before response headers arrive. The store consumes the proposal ID once. A retry can receive a timeout even if the first submission succeeded. For a network or ambiguous server failure, [the room](../web/room.js) checks current state and signed receipts for up to four seconds. It never asks for a second approval.

[Recovery](../web/purchase-recovery.js) checks the original store and guest, event, revision, mint, price, exact transaction bytes including the memo, guest signature, recorded state and settlement. A matching owner or price alone is insufficient. If the guest changes, a newer action replaces the sale, or the receipt cannot be checked, the UI leaves the purchase unconfirmed. The player can inspect **My records** before taking another action. Closing the tab also clears the in-memory pending request. [The fault drills](EVIDENCE.md#the-purchase-succeeded-and-its-reply-disappeared) include a failed outgoing request, a lost reply and a restart.

## Where MagicBlock matters

The [program entrypoints](../program/src/lib.rs) use the Ephemeral Rollups SDK to delegate the market and record and schedule commits. The [RPC shop](../server/rpc/shop.mjs) sends player instructions to the ER, then commits the affected accounts together at the end of the action. It polls the base accounts until owner and data match expectations. It fetches the actual validator-signed [transaction bytes](https://solana.com/developers/docs/rpc/http/gettransaction), checks the DLP program, signers, instruction types and affected accounts and attaches them to the local RPC receipt.

The base commitment follows the ER instruction. A failed RPC response does not roll the original instruction back. The RPC room is disposable. It rotates a delegation before its configured commit allowance is exhausted and probes writability before accepting another operation on a renewed account. The single-player UI never asks for 32 wallet pop-ups. The browser still signs each submitted note separately.

In the standard shop the same SBF program executes through MagicSVM, with a local operator, signed snapshots and a recovery journal. Those receipts have no independent base-validator signature. In the local RPC example, Surfpool and the MagicBlock Ephemeral Validator are both running. Its base transactions use [versioned Solana messages](https://solana.com/developers/docs/core/transactions/versioned-transactions). See [the decoder](../shared/settlement.js). The local validator identity is public test infrastructure and does not authenticate a public deployment.

### Optional browser room

[The room](../scripts/devnet/room.mjs) serves one archived Afterglow on a separate market. A local rehearsal uses two validator processes. In public mode the operator explicitly chooses a new devnet sponsor from the terminal, verifies the target and initializes the market before serving any request. HTTP cannot change the target or deploy a program. Room writes require same-origin requests and public mode also requires the operator code. The browser scopes guest keys by operator, cluster and guest slot. The code authorizes use of the sponsor. It does not replace guest signatures.

[Room limits](../server/rpc/stage.mjs) apply at proposal and again inside the serialized authorization queue. A beat can be submitted once per run. An explicit program refusal never earns a grade. The operator pauses queued writes on an ambiguous RPC result. The browser checks signed receipts, the recorded price split, the guest intents and a validator commit before enabling playback of the sale. Its local timing diagnostics are independent of scoring. The operator remains responsible for reception timestamps and availability.

## Public devnet demonstration

The [recorded public demonstration](DEVNET.md) delegates its own market and record to MagicBlock Asia. Two scripted keys signed 32 taps each using the same intent format as the shop. The validator committed the pressing, pass and first sale to Solana devnet. The buyer withdrew the SPL unit and transferred it to the helper. After deposit the same record was delegated again, relisted and purchased for 120 credits. The operator funded guest test credits and supplied timing. The buyer holds the record claim and the single token remains in escrow. This recording is independent of the five local duet sessions and the Daybreak pressing.

The public binary is the sBPF v3 build from the same Rust source. The player pins the operator and the three original receipt identifiers. The resale view also pins the subsequent buy. The eight-receipt history includes the full withdrawal, transfer, deposit and relisting path. The [verifier](../scripts/devnet/evidence.mjs) compares program bytes, delegation messages and inner calls, signed commits, account data, the single SPL unit and custody with base RPC responses. The offline command replays game instructions against the public build, with a rent rate of 2,575 lamports per byte for the recorded account sizes. It checks the signed post-state and reports local compute usage separately. Existing local recordings retain exact metering checks.

## What can a listener verify?

At a second boundary the local rollup’s reported block time can be one second ahead of the clock the program read. With no block time, the transport labels the local submit second as an estimate. When that second matches the signed time and the reported cost is exactly one compute unit lower, replay checks the previous clock tick too. Both executions must succeed and write identical accounts. The final compute count must match exactly. The [signed boundary test](../tests/fixtures/rpc-clock.json) covers both observed and estimated timestamps. No input, grade or price is adjusted.

The sample links three receipts for the pressing, pass and purchase. Each contains a signed envelope, transaction bytes, the relevant pre-state, and post-state. The [offline player](../web/edition.js) verifies signer keys, ordering and relationships between takes, input timing, the melody, price, payment split and the included validator commitments where available. [The command-line inspector](../scripts/inspect.mjs) additionally runs [the verifier](../server/verify.mjs) with the pinned SBF binary in a fresh VM. It replays the relevant changes from the supplied snapshots. Historical blockhash expiration is intentionally skipped for replay.

These checks do not establish the operator's honesty, all preceding ledger history or current public ownership. A signature authenticates the message that was signed. It does not authenticate an HTML program or the visible pixels of a container carrying a receipt. Inspect untrusted files with the CLI or open original signed PNG files in a trusted player. Open executable HTML only from a trusted source.

**Trace every beat** checks hashes for both local comparison recordings before verifying their receipts, all 316 signatures and the six local base commits. It compares the same market data, listing terms and 64 key choices across two independent rooms. It displays each timing after lag compensation and each running price. The CLI adds SBF replay. The player recognizes the scripted examples by their verified operator and sale references even when a listener imports a different file format.

**Hear the timing** renders a short comparison from the checked offsets. Three metronome clicks are 500 ms apart. A lower sound falls at the third click plus the adjusted offset for that take. The comparison retains the full timing error for listening. Side B uses a tenth of it in the arrangement. A wrong key scores zero even with perfect timing.

## What can a listener change?

On a fresh listing, the shop previews the same scored notes in the lead role for a purchase and the backing role for a pass. In Afterglow those roles use sampled piano and guitar. The response offsets are 250 ms and 375 ms into each beat, respectively. The [arrangement](../audio/score.js) keeps the helper in the backing role through the handoff, duet, playback and export. Previewing a part changes neither the note codes nor the quote. In the demo, **Players only** fades the band and the market melody out together. The buyer and helper continue on the same audio clock.

The eight-record arcade keeps practice takes in memory. Its [playable PNG](../web/arcade-file.js) carries a catalog identifier, a turn number and one or two streams of 32 timing codes. The arcade reconstructs the title, artwork, listing and prices from the bundled catalog. It recomputes scores, rejects malformed or mismatched takes, and keeps imports out of personal bests. A first part carries the original assist into a second player's turn. Anyone can edit an unsigned performance. These files cannot confer ownership, move credits or stand in for a signed shop record.

The standard [practice links](../web/arcade-link.js) use the same catalog and note checks. A fragment of up to 161 characters contains a version, the original arcade cut digest and one or two canonical base64url note streams. Each stream decodes to exactly 32 timing codes in the range 0–181 with at least one scored note. `#duet` with a first part starts the recipient at the public offer. `#race` includes the original helper when racing a duet. No private or public guest key, mint, receipt, balance, host-supplied price or profile travels in the fragment. A shared link reveals its timing codes to anyone who has it. The standalone file displays the fragment as a code and omits the local file path.

A [guest pressing](../web/shared-cut.js) or a different listing price needs its own code. `#press=v1` is a separate unsigned practice format of at most 520 characters. It carries bounded fields for title, serial, artwork, mix, asset, ask, floor, first timestamp and 32 price deltas. These are user-supplied practice data. The arcade recomputes lanes and scores, loads only bundled art and sounds, and leaves the catalog unchanged. A guest code discloses its title, prices and any included notes. Its serial is a label and confers no ownership.

The [social card](../web/card-print.js) carries the original signed edition when exported from a verified player or shop. Practice replies remain unsigned. The QR uses a practice fragment, or a link to the configured arcade path on eligible HTTPS origins. An image sent through chat can lose the embedded music packet and still carry a readable QR. **Read QR image** decodes the selected image locally and extracts only a recognized practice fragment, without following a supplied host.

[One more beat](../shared/coach.js) recomputes the integer price with one Perfect in a separate copy of the notes. The player hears four beats before and after the change. This never signs a tap, adjusts a deadline or edits an export. For first parts in the arcade the amount refers to the next starting price. [Personal history](../web/personal.js) keeps up to 64 anonymous groups of scores in browser storage, with a memory fallback. Keys depend on the chart, terms, backing, goal, mode and shop guest where applicable. Reopening the same signed offer does not create another attempt. Watching and importing are excluded.

The signed count in the shop follows the accepted attempt mask, including signed misses. A pending press does not change the count. In the pinned devnet replay, the browser ties the press and its signature to the beat index in each verified intent. The recorded `rpcMs` measures the operator’s interval from signing to the confirmed rollup response. It excludes browser delivery time and Solana finality. The no-helper mix omits only the reply and applies the buyer's recorded notes to the original, unassisted listing.

The offline **Beat the buyer** challenge reuses the signed ask, minimum and assist. It runs entirely in the listener's browser, compares prices at each completed note and leaves the actual sale intact. The eight-beat practice round and its timing advice are local. There is no new operator, signature, balance or inventory change.

The [challenge PNG](../web/challenge.js) carries the original recording plus one **unsigned** practice part. It names a format, mint, played purchase receipt and 32 note values. The player rejects mismatched references, extra fields, bad encodings and empty performances. It computes the points and simulated offer from the supplied notes. Anyone can generate those notes. A new challenge replaces the previous practice part. The friend’s result has no evidentiary value for a sale.

[Solo playback and exports](../audio/score.js) let a listener isolate the rhythm, market melody or either performer. WAV uses the whole 16-second timeline even if playback skipped a silent intro. A nonlinear stereo output stage runs on each render, so summing the solo WAVs can sound different from the rendered full mix. MIDI reproduces note events and timings. The sound of an external instrument can differ from the sample library.

The [full song](../audio/album.js) lasts 128 seconds. Market, helper, buyer and duet cues appear at 0:32, 0:48, 1:20 and 1:36 on the two-player version. Player switches use a common clock. **Save WAV** renders the current selection at 48 kHz in 16-bit stereo. The 16-second MIDI describes the score and a backing guide. A recorded sale label is linked to the underlying signed performance. A later direct resale retains that original quote as history, and **Practice** identifies an unsigned take.

## A token and a listening copy

[The transfer trials](EVIDENCE.md#follow-one-token-through-two-sales) cover the public devnet mint and a second independent mint on two local validators. The [custody replay](../scripts/custody.mjs) checks the unit's mint, authorities and token accounts, links consecutive signed snapshots and compares both parts and their MIDI export after each transition. The [resale player](../web/edition.js) checks the pressing, helper, original buy and later buy. The full sequence of eight receipts, including the actions between purchases, is in [devnet-ownership.json](../assets/devnet-ownership.json) for the public path and [ownership.json](../assets/ownership.json) for the local path.

## Boundaries of this prototype

| Risk | Check | Remaining exposure |
| --- | --- | --- |
| A second purchase or a substituted approval | Exact instructions, consent bytes, one-use proposal, revision and balance checks | A lost response may still require manual inspection of the ledger. |
| Falsified timing or automated taps | Player signs each intent. Program checks its index, window, lag cap and first attempt. | The operator supplies arrival time and can delay or withhold input. Signing does not establish human skill. |
| Stale prices | Three simultaneous accounts, pinned archives, freshness at confirmation, gap reset | A local mirror trusts its upstream connection. A signed record alone cannot attest to the upstream service. |
| A copied song or substituted wallet | Mint, owner, token accounts, receipt chain and authority checks | Anyone can copy the recording. Current ownership needs a fresh account read. |
| A misleading player or changed renderer | Trusted release checksums and independent CLI replay | An untrusted HTML file can misrepresent its own contents. Audio samples and images are external to the on-chain score. |

[Alternative designs and test limits](EVIDENCE.md#why-this-split)


This is a small, single-writer room with finite membership and a shared market account. It has no Sybil defense, external wallet recovery, private inventory, anti-bot guarantee or mainnet configuration. A private signing key generated for a local shop is held on that machine. Local test credits have no redemption against real funds. The printed copy represents a single token and does not grant exclusive rights over an underlying musical pattern. A production market would require reviewed operator and upgrade authorities, independent account monitoring, capacity planning, abuse controls and a separate security review.
