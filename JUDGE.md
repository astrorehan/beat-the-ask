# Beat the Ask: guide for judges

Beat the Ask is a rhythm game where playing well lowers a record's price. Walk away and part of your discount stays for the next player. If they buy, you can earn a share, and both performances become one duet. Every tap in a shop round is signed by the player and graded by a Solana program built to run on a MagicBlock Ephemeral Rollup.

Start with one of these. None needs a wallet, an account or real money.

1. **[Hear the sale](https://beat-the-ask.vercel.app/)**: choose **Hear 96 → 86 cr**.
2. **[Race the buyer](https://beat-the-ask.vercel.app/devnet.html#challenge)**: 16 seconds, four keys. Beat 86 credits.
3. **[Open the record delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet)**: our program calling MagicBlock on Solana devnet.

| | |
| --- | --- |
| **Pitch and demo video** (2:45) | https://youtu.be/Sw0BFq5U26k |
| **Demo** | https://beat-the-ask.vercel.app |
| **Multiplayer shop** | https://beat-the-ask.astro.ai.id |
| **All eight records** | https://beat-the-ask.vercel.app/arcade.html |
| **Devnet replay** | https://beat-the-ask.vercel.app/devnet.html |
| **Program on devnet** | [`5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP`](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet) |
| **Program source** | [`program/src/lib.rs`](program/src/lib.rs) |

## The two-minute path

1. **Hear what a pass is worth.** On the [demo](https://beat-the-ask.vercel.app/), choose **Hear 96 → 86 cr**. The buyer plays piano. Four seconds in, the first player's guitar joins. Alone, the buyer would have paid 96. With the guitar they paid 86. The seller got 85 and the guitarist got 1.
2. **Take the buyer's seat.** Choose **Practice · 86 cr**. Press D, F, J and K as the shapes cross the white line, or tap the pads on a phone. The lower offer wins.
3. **Check the speed.** Select **MagicBlock devnet**, then **Inspect tap** to open the slowest of the 64 confirmations. Choose **Play from here** to hear it in the song.

**Have a second browser?** Open the [shop](https://beat-the-ask.astro.ai.id/) in one and [Guest 2](https://beat-the-ask.astro.ai.id/?guest=2) in the other, then pick the same record. Play and pass in the first. Finish the duet and buy in the second.

## Why it needs MagicBlock

A beat lasts 500 ms, and each one can change what someone pays. The market and the record are both delegated, so the program can grade every signed tap during the song and settle the sale in one instruction. MagicBlock then commits both accounts back to Solana.

| Signed taps on devnet | Median | p95 | Slowest | Under one 500 ms beat |
| ---: | ---: | ---: | ---: | ---: |
| 64 | 36.93 ms | 99.16 ms | 308.78 ms | 64/64 |

The operator measured these from signing to the confirmed rollup response. They exclude the player's own network delay and Solana finality. [How we measured](docs/EVIDENCE.md#reproduce-the-numbers).

## Transactions you can open

All on Solana devnet, all for the same single-supply token.

| Step | What happened |
| --- | --- |
| [Record delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) | The program handed the record to MagicBlock. |
| [Pass](https://explorer.solana.com/tx/4J4ohAedXYwwqqVx6YRgpmcRnyJPdUHMSzNK3q9AT27n19zpxncbKFBVxGEoRaBn422dCheij8dmbKMaNFspfWbW?cluster=devnet) | The first player left 20 credits of discount for the next one. |
| [Sale](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) | The buyer paid 86. The seller got 85 and the first player 1. |
| [Wallet transfer](https://explorer.solana.com/tx/4PZr3AmSdNVHCvpMA2VMUr9GQsTRenKqPC33cAfb8Rw2YRHbaF3WacSmyf9rzo4eEW1hnVegJC2ekwxVFjx7akVy?cluster=devnet) | After withdrawing it, the buyer sent the token to the first player. |
| [Resale](https://explorer.solana.com/tx/2e6pHRxTTe92bqivkV9UQovnVLRcvW2jB7PX39tueez5RuyS23zwaKJGb2tSY79pdsLxbmRmYkAEVbD5opeDKHiL?cluster=devnet) | It sold again for 120, with both performances intact. |

Individual taps ran on the rollup, so Explorer does not list them as base-layer transactions. [Every transaction and address](docs/DEVNET.md).

## What the program refuses

| Attempt | Error |
| --- | --- |
| Submit a note without the player's signature on that exact note | [`TapSignature`](program/src/rhythm.rs) |
| Play the same beat twice | [`Attempt`](program/src/state.rs) |
| Charge a price other than the one the program computes | [`Quote`](program/src/state.rs) |
| Replace a saved pass without a higher score | [`NoImprovement`](program/src/lib.rs) |
| Buy your own record | [`SelfTrade`](program/src/state.rs) |
| Act on terms that have since changed | [`Revision`](program/src/state.rs) |

The price formula also never goes below the seller's floor, and a missed note never costs credits.

## Check it yourself

On Linux or macOS with Node.js 22.18 or newer. On Windows use WSL2, because MagicSVM has no native Windows build.

```sh
npm ci
npm run evidence
npm run devnet:verify
```

`evidence` runs offline. It checks 948 signatures and replays six duets through the compiled program. `devnet:verify` compares the saved record with public devnet history. Neither needs a key or sends a transaction.

## Current limits

- **Test credits only.** Nothing here has real value or runs on mainnet.
- **The public shop is not on devnet.** It runs the same program in a shared MagicSVM instance on our server. The devnet sale is a separate recording.
- **The recorded players were scripted.** We have no human playtest results to report.
- **The operator is trusted for timing.** It supplies when each tap arrived and could delay or drop one. It cannot sign a tap for a player.

[Full trust model](docs/PROTOCOL.md#boundaries-of-this-prototype)

## If something doesn't work

- **The record is taken or sold out.** Play the [arcade](https://beat-the-ask.vercel.app/arcade.html), which never runs out.
- **No sound.** Click the page once and check that the tab is not muted.
- **An Explorer link looks empty.** Set the cluster to **Devnet**.

More: [README](README.md) · [Development timeline](README.md#development-timeline) · [Protocol](docs/PROTOCOL.md) · [Evidence](docs/EVIDENCE.md)
