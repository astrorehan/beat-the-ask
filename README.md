> **Judging Beat the Ask?** Start with [JUDGE.md](JUDGE.md), a three-minute read: the two-minute path, the transactions
> you can open, why it needs MagicBlock and what the program refuses.

# Beat the Ask

**[Watch the pitch and demo (2:45)](https://youtu.be/Sw0BFq5U26k)** · **[Multiplayer shop](https://beat-the-ask.astro.ai.id/)** · **[Play the demo](https://beat-the-ask.vercel.app/)** · [Play all eight records](https://beat-the-ask.vercel.app/arcade.html) · [Replay the devnet sale](https://beat-the-ask.vercel.app/devnet.html) · [Bahasa Indonesia](https://beat-the-ask.vercel.app/?lang=id)

**Walk away from the shop and you can still end up on the record.**

Beat the Ask turns 32 market prices into a 16-second rhythm game. Hit the notes to lower a record's price. Buy it, or leave the next player a lower starting price. Only the strongest pass stays. If they buy with your help, you can earn part of the savings. Their piano and your guitar become a duet. Both players can keep the song. One can sell the record.

![Beat the Ask. Afterglow starts at 128 credits and sells for 86.](showcase/cover.webp)

Built for [Solana Blitz v11](https://luma.com/9psgd8hp). **[Deployed on Solana devnet](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet)** with a [MagicBlock delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) and [finalized sale](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet). The multiplayer shop uses a shared MagicSVM instance on a VPS and test credits. You can play, listen and check the receipts without connecting a wallet or spending money.

## Hear what ten credits sound like

Open the [interactive demo](https://beat-the-ask.vercel.app/) in your browser. For offline play, extract **Beat-the-Ask.zip** and open **index.html** on desktop. The demo works offline in English and Indonesian. No account, installation or wallet is needed.

[One-minute walkthrough](docs/PITCH.md#a-one-minute-walkthrough) · [Panduan rekaman satu menit](docs/REKAM.md)

1. **Select Hear 96 → 86 cr.** The piano is the buyer's signed performance. Four seconds in, the first player's guitar joins. Choose **Players only** to cut the band. Switch between the two prices to hear the same piano with and without the guitar. The buyer would have paid **96** alone. The duet sold for **86**. The seller received **85** and the helper **1**.
2. **Take the buyer's seat.** Choose **Practice · 86 cr**. Hit D, F, J and K when the matching shapes cross the white line, or tap the pads on a phone. A lower offer wins. This practice race leaves the purchase intact.
3. **Keep the music.** Choose **Full song · 2:08**. Jump to **1:36 Duet**, switch each musician on or off, then save the mix as a stereo WAV. After your own round, **Hear my duet** jumps straight to your part.
4. **Follow the token.** In the demo's ownership section, trace the SPL token from escrow into the buyer's wallet and on to the helper. The [wallet transfer](https://explorer.solana.com/tx/4PZr3AmSdNVHCvpMA2VMUr9GQsTRenKqPC33cAfb8Rw2YRHbaF3WacSmyf9rzo4eEW1hnVegJC2ekwxVFjx7akVy?cluster=devnet) and the [120 credit resale](https://explorer.solana.com/tx/2e6pHRxTTe92bqivkV9UQovnVLRcvW2jB7PX39tueez5RuyS23zwaKJGb2tSY79pdsLxbmRmYkAEVbD5opeDKHiL?cluster=devnet) both settled on Solana devnet. **Listen after resale** opens the original duet on that same mint.

| Listen to both players | Check every signed tap |
| --- | --- |
| ![Afterglow playing the two recorded parts at the same time](design/shots/album.webp) | ![Devnet response times for the helper and buyer alongside the ledger](design/shots/evidence.webp) |

## Two public sales on one mint

Select **MagicBlock devnet** in the demo. The chart compares the median, 95th percentile and slowest confirmation with one beat. Choose **Inspect tap** to see the slowest confirmation. Select **Play from here** to follow the key, offer and confirmation time together.

**Beat-the-Ask-Devnet.html** replays the [actual scripted test sale](docs/DEVNET.md) on Solana devnet and MagicBlock Asia. Choose **Replay · 32 sec** to see both turns or **Inspect** to hear a selected tap and see the signatures. Under **158 signatures checked offline**, select the slowest bar. The helper's K on beat 22 still scored 2/2.

| Signed attempts on devnet | Median | p95 | Slowest | Under a 500 ms beat |
| ---: | ---: | ---: | ---: | ---: |
| 64 | 36.93 ms | 99.16 ms | 308.78 ms | 64/64 |

These are operator measurements from signing to the confirmed rollup response. They exclude player network delay and Solana finality. The two guests were scripted. The operator supplies tap times. The [delegation and settlement](docs/DEVNET.md#what-landed-on-solana) are public. The public arcade runs in your browser. New shop purchases stay in the shared test market. They do not send transactions to devnet.

With Node.js 22.18+ and npm in the extracted source directory, run

```sh
npm ci
npm run evidence
```

This offline check replays **six duets** with distinct mints, one on devnet and five on local validators. That gives **384 distinct signed inputs, 948 signature checks and 432 program replays**. It also checks two continuations through wallet transfer and direct resale, one public and one local, plus a separate live-price pressing. For a read-only comparison against current public history and custody, run `npm run devnet:verify`. See [all six runs, failure drills and measurement limits](docs/EVIDENCE.md).

## Play with someone else

Open the [multiplayer shop](https://beat-the-ask.astro.ai.id/) in two browsers. Select the same available record. Start a round in the first browser and choose **Watch** in the second. Play a few notes, then pass the discount. The second player can finish the duet and buy the record with test credits. To try both roles on one device, use [Guest 2](https://beat-the-ask.astro.ai.id/?guest=2).

- **Scan a playable record.** Open the demo's **record/Afterglow-Devnet-Card.png** in the player to check the two signed sales. To race a copy that has been resized by a chat app, choose **My takes → Open code → Read QR image** in the arcade. Both racers start at 108 credits. Try to beat 86.
- **Find one more beat.** Select **Compare** after a round. Hear four beats as played, then the same phrase with one note on time. The price preview applies the same integer rounding. Your offer stays unchanged. Best and previous results compare the same terms on this device.
- **Play all eight records.** Open **Beat-the-Ask-Arcade.html** or **Arcade.html**. Choose **Play solo** or **Play duet**. Every round lasts 16 seconds. Each record has a 2:08 arrangement, from the guitar and vocal cuts on Afterglow to High Tide's alto sax and Velour's grand piano.
- **Pass a take.** Choose **Share my part** or **Share duet**. The hosted arcade can share a link. For downloaded copies use **My takes → Open code** or **Save playable PNG** and **My takes → Open PNG**. Practice offers are unsigned. Save a PNG, WAV or MIDI before closing the tab.
- **Try a ready-made challenge.** Open **record/Afterglow.html**, choose **Open file** and select **Afterglow-Challenge.png**. Its unsigned track scores 48/64. Beat 75 credits from the same starting price. Pause the replay to compare offers at each beat.
- **Trace a live quote.** Open **Beat-the-Ask-Daybreak.html** and expand **Why this key?** A real SOL/USD tape moved less than one cent. Drag the chart to hear how a reading chooses a key. The read-only subscription supplied prices for a local MagicSVM pressing.

| Pick a record | Hit the white line |
| --- | --- |
| ![Afterglow and the illustrated shop shelves](design/shots/shop.webp) | ![Four lanes of notes and the current offer](design/shots/play.webp) |
| **Hear your part** | **Keep the duet** |
| ![The buyer's 86 credit offer after 20 shared credits and 22 from their play](design/shots/ticket.webp) | ![The finished record, total savings and helper payment](design/shots/purchase.webp) |
| **Explore the melody** | **Race the buyer** |
| ![High Tide in the shop, with a pitch and key tied to the ETH chart](design/shots/prices.webp) | ![Two players racing from the same starting offer, with the lower offer in the lead](design/shots/race.webp) |
| **Compare your replay** | **Press a new record** |
| ![Offers at beat 29 in an offline race with the buyer](design/shots/replay.webp) | ![Pressing studio with a sleeve, market source and song preview](design/shots/studio.webp) |

## Run the shop

From the project directory with Node.js 22.18 or newer and npm, run

```sh
npm ci
npm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/) or [Play for less](http://127.0.0.1:4173/#play-for-less) to see the first available offer. Start the 16-second round to reserve the record. Decide whether to buy, pass or leave when the music stops. First launch builds the site and creates a private store under `.local/beat-the-ask/shop/`. An existing store resumes on restart. Leave the terminal open while playing.

- **Play 16s duet.** Add your piano to Afterglow even if someone has bought the last copy. After the round, hear your solo offer change into a duet at the same point in the song. Practice leaves the shop untouched.
- **Play the market together.** Once 32 fresh SOL/USD prices arrive from Pyth via MagicBlock Asia, **Press & play** opens a single local edition. For three minutes everyone in this store plays the same chart. **Offers** shows up to three guests with the lowest completed offers, each linked to its receipt. A purchase closes the original listing. Find past rounds under **Record story → Session offers**.
- **Trace the value of one copy.** Choose **Price history & contributors** in the record story to compare completed sales, see the musicians and hear the original and current record over the same four beats. During a round, slow devices automatically reduce visual effects. **Play settings** shows local input and audio timing estimates after play.
- **Try the MagicBlock room.** On Linux x86-64, run `npm run room -- --rehearse` and open [the local room](http://127.0.0.1:4174/live.html). Pass in Guest 1, switch to Guest 2, buy and inspect both turns. A separate [operator command](docs/RUNNING.md#one-edition-room) is required to activate public devnet. Normal startup leaves it disabled.
- **Explore the crate.** Use the left and right arrows or swipe the featured sleeve. Filter by SOL, BTC or ETH. Open the grid to see every listing. **Play all** plays the filtered crate once, starting at the featured record. During a preview, choose **Prices** (the chart icon on small screens) and move the playhead to see how each market reading became a key and a pitch.
- **Use the turntable.** Tap the jacket or the blue start key to preview. Drag the spinning record left or right to seek. Move the silver fader for volume or tap the round knob to mute. The black keys skip between records. The controls below the deck also work with the keyboard.
- **One player.** Below the crate, choose **Hear the duet** to listen or **Play challenge** to [race the buyer](http://127.0.0.1:4173/example.html#challenge). Try the keys, practice eight notes and check your timing before the 32-note round. Use the full-screen control where supported. Escape leaves full screen first.
- **Instant practice.** [Practice solo](http://127.0.0.1:4173/arcade.html#play) and [Practice duet](http://127.0.0.1:4173/arcade.html#duet) work even when the shop is sold out. The arcade runs separately and never reserves a record. In a shop round, the signed count advances only when the local program accepts a tap.
- **Watch a real turn.** Open **Market floor** below the turntable and choose **Watch in Guest 2 tab** when the shop is quiet. Play in the first tab. Watch the signed count, public price and personal offer in the second. **Watch** follows the round. **Take turn** opens an available pass. If you already passed, choose **Finish in Guest 2 tab** beside your open pass. The store reports zero live players when nobody is playing.
- **Two players.** Choose Afterglow and **Play for less**. Hit D, F, J and K or tap the matching shapes on the white line. After a good first round, preview **Piano** to hear what you would buy or **Guitar** to hear the part you could pass on. Choose **Pass it on**. Use the [second guest](http://127.0.0.1:4173/?guest=2&record=1) to finish the record, audition the mix and buy. Return to **My records → Sales you helped** in the first guest to see the split and save the original duet. The helper sees the extra savings, their reward and a listening button even if they still have the pass receipt open. Collection highlights come from the last 64 shop events. **Record story** traces this mint further back through linked receipts kept by the shop.
- **Make a record.** Select **Press vinyl**, choose BTC, ETH or SOL, a cut, mix and sleeve. Play the preview, press one copy and list it. The archive works immediately. Live cuts need a fresh series of quotes.
- **Keep the record.** Save the playable sleeve PNG after purchase or open **My records** to play, share or manage each numbered pressing. **Duets you bought** and **Sales you helped** replay the original sale while it is in recent activity. Download the player to keep that version, even after a transfer. You can also export a stereo WAV or multitrack MIDI. The SPL token stays with its owner. Open signed PNGs in **My records** and unsigned arcade PNGs in **My takes**.

For a fully disconnected shop after installation, start with `BTA_OFFLINE=1 npm start`. The [Docker recipe](docs/RUNNING.md) serves the same shop with a persistent volume. The [Indonesian guide](docs/PANDUAN.md) covers the prepared materials.

[Eight original sleeves](design/shots/sleeves.webp) · [Models, renders and sound](docs/CREDITS.md)

## Rebuild the offer

In the included [Afterglow recording](assets/afterglow.json), two scripted guests play at normal speed on a local Solana validator and a separate MagicBlock Ephemeral Validator. A seller lists the only copy at **128 credits** with a **64-credit minimum**.

| Turn | What happens | Price in credits |
| --- | --- | ---: |
| Pass | The first player earns 40/64 points. Their private offer expires when they pass. | 88 |
| Shared cut | Half the 40-credit discount stays on the listing. | 108 |
| Buy | The buyer earns 32/64 points, cutting the remaining gap to the minimum in half. | 86 |
| Split | The buyer would have paid 96 on their own. The helper earns 10% of the extra 10 saved. | 85 seller + 1 helper |

The helper gets paid only on a qualifying sale. A stronger pass replaces the previous helper and their potential reward. If the second player scores 48 instead, their own offer is 75. Passing changes the next starting price from 108 to 104. The shop always computes the shared discount from the seller’s original 128 and floor of 64. Buying is optional and missing a note never spends credits. The seller chooses the price range up front.

### How much is one beat worth?

On **index.html**, choose **Play one note**, start the count and press K on four. Drag the key or use the arrow keys to hear the difference. **Verify both takes** opens the two local examples at the relevant beat.

In an earlier session, a late K on beat 16 made the same buyer score cost **0.25 credits more**. We kept both signed performances. Run **`npm run compare`** to reproduce the difference. It replays six receipts, checks 316 signatures and compares the 32 market observations, the listing terms and every signed key choice.

| Independent session | Helper's beat 16 | Helper score | Next ask | Buyer score | Paid | Seller | Helper |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [First take](assets/late-note.json) | 166 ms late · Good | 39 | 108.50 | 32 | 86.25 | 85.28 | 0.97 |
| [Final take](assets/afterglow.json) | 45 ms early · Perfect | 40 | 108 | 32 | 86 | 85 | 1 |

The two local rooms have distinct operators, guests and mints. Arrival times vary across the performances. Only one of 64 grades changes. Timing is measured after the program's latency adjustment. The demo's **Trace every beat** view verifies both recordings in the browser. Choose **Hear the timing** to hear the key press against the third click in each take. The CLI also executes the compiled Solana program against the recorded states.

Run **`npm run inspect`** to check the included signatures, rebuild the melody and replay the recorded changes in a fresh MagicSVM instance. It reads the public fixture and program binary only. The expected result includes **64 inputs, 158 signatures, three validator commits** and the split above. Provide a downloaded file after `--` to check another record.

```sh
npm run inspect
npm run inspect -- path/to/record.png TRUSTED_STORE_PUBLIC_KEY
npm run verify -- path/to/receipt.json TRUSTED_STORE_PUBLIC_KEY
```

Compare the store key against an independent source before relying on an unfamiliar recording. Receipts document historical actions. The operator supplies the initial snapshots and input arrival times. Anyone with a signing key can automate a performance. A receipt cannot prove that a human played, that a public network accepted the action, or that the recorded owner still holds the token.

## What runs where

| Component | Role |
| --- | --- |
| [Solana program](program/src/lib.rs) | Press and escrow the only SPL unit, delegate accounts, verify player inputs, grade timing, enforce seller terms and settle the buyer, seller, helper and owner in one instruction. |
| [MagicBlock](server/rpc/shop.mjs) | Run the delegated market and record on the fast path. Send individual signed inputs. Commit both accounts after a sale and release accounts for base-layer transfers. |
| [Market feed](server/feeds.mjs) | Read synchronized Pyth Lazer feed accounts from the MagicBlock Asia devnet endpoint. The default local runtime mirrors these accounts into the SBF program. Archived cuts have pinned hashes. |
| [Audio engine](audio/score.js) | Map four lanes to a chord progression. Render the signed parts over eight produced backing tracks or arrange a fresh cut with sampled instruments. [Music credits](docs/CREDITS.md). |
| [Portable player](web/portable.js) | Check signatures and prices, replay the two parts, run the buyer challenge, make an offline jam and export WAV or MIDI without network access. |
| [Record story](web/lineage.js) | Page through one mint’s signed changes. Check wallet transfers against the SPL instruction, hear earlier performances and inspect the receipts. |
| [Market floor](web/floor.js) | Follow live turns and accepted taps from the same event stream as the game. The private offer and public price are shown separately. |
| [Offline arcade](web/arcade.js) | Practice on all eight house records in a single file. Shares the timing, scoring, artwork and audio with the shop. Practice notes stay in the tab until exported. A bounded score history can persist on this device. |

The default shop uses MagicSVM. For a separate local Solana RPC and MagicBlock ER, run `npm run start:validator` on Linux x86-64. This starts a fresh room with archive cuts. `npm run test:validator` takes two guests through 64 signed inputs, sale, base commit, token withdrawal, transfer, return, resale and credit redemption. No private deployment signer is needed for that test.

## What happens when the connection fails?

- **Lost purchase reply.** In four two-validator browser trials the connection was cut after the sale committed. The app checked the exact signed approval against the receipt. Four purchases, one charge each. Median click to verified receipt was 1,107.5 ms, worst 1,519 ms. A separate interrupted test process produced no result. Reproduce with `npm run test:lost-sale`.
- **Interrupted live prices.** Three post-fix trials cut a real read-only price connection. The store rejected both new and already signed presses, then collected 32 fresh quotes. Median refill was 16.502 seconds, worst 16.510. Reproduce with `npm run test:feed-break`. All presses were local.

[The signed snapshots](docs/EVIDENCE.md) cover outcomes. Connection losses were deliberately induced. Only the test harness observes the cuts.

## Tests and limits

The source suite includes **126 Node tests**, **four Rust tests** and **45 Chromium tests** plus a separate [two-validator room rehearsal](tests/room.mjs). The [accessibility suite](tests/a11y.mjs) scans **42 views**. Automated checks cover part of the experience. Keyboard, contrast and assistive technology still need manual review.

The [quote test](tests/quotes.test.mjs) checks 8,433,100 gap, score and eligibility combinations plus eight payouts in the compiled program. [Chart tests](tests/custom-cut.test.mjs) cover 1,200 generated series. [One More Beat](tests/coach.test.mjs) checks 4,225 score pairs. [The validator test](tests/validator.mjs) also follows the receipt links back from resale to the original press. [Browser tests](tests/) cover two guests, timing, exports, transfers, keyboard and touch. [Full test commands](docs/RUNNING.md#inspect-build-and-test).

These sessions are scripted. Use the [first-time player protocol](docs/PLAYTEST.md) to measure unprompted play and replay separately. A guest can automate perfect taps. The operator can delay or suppress an input. A signed recording describes a historical action. Ownership today requires a current account check. Sharing a song does not transfer the token or grant copyright. The local single-writer store has no real-value settlement, public wallet recovery or Sybil protection. [Trust boundaries and alternatives](docs/EVIDENCE.md#why-this-split).

## Development timeline

We built locally and published the repository on 21 December 2026, so the first commit contains most of the project. Dated records cover the earlier work:

- **18 December.** [Research and choice of idea](docs/RISET.md), in Indonesian.
- **19 December.** [Program deployment, both delegations and the first sale](docs/DEVNET.md) on Solana devnet, with explorer links.
- **20 December.** [Failure drills](docs/EVIDENCE.md#failure-drills-on-20-december-2026) and the continued devnet history.
- **21 December.** Public repository, hosted demo and multiplayer shop.

## Reproduce the work

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run test:accessibility
npm run test:recovery
npm run test:validator
npm run test:duet
npm run release
npm run test:arcade
npm run test:showroom
npm run test:hosted
```

Run the suites sequentially. With Playwright Chromium and Python 3.9+ installed, `npm run release` creates and checks the demo ZIP, source ZIP, the standalone arcade, local and devnet players, Daybreak, the playable QR card, signed evidence and both A4 pitch sheets. Open `showcase/index.html` directly or use `BTA_DEMO=showcase npm start` for the combined shop and demo. [Build and test details](docs/RUNNING.md) cover dependencies, checks and the separately guarded devnet tools.

[Technical notes and trust model](docs/PROTOCOL.md) · [Demo and pitch](docs/PITCH.md) · [Submission draft](docs/SUBMISSION.md) · [Design research in Indonesian](docs/RISET.md) · [Art, audio and credits](docs/CREDITS.md)
