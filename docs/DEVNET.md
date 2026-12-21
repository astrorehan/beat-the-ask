# Afterglow on Solana devnet

**Use the [record delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) for the Explorer integration field.** Open its inner instructions to see Beat the Ask invoke MagicBlock’s delegation program. The [settlement](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) is the validator’s later commit of both the record and the market. Select **Devnet** in Solana Explorer.

The [program address](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet) for the optional on-chain activity field is `5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP`. The [submission form](https://build.magicblock.app/?stage=blitz#submit) checks program delegations. Keep the entrant’s prize wallet separate.

The [optional room](RUNNING.md#one-edition-room) uses a fresh mint and separate guest keys. **ER rehearsal** runs locally. The Explorer links on this page belong to the original recorded sales and remain independent of any browser rehearsal.

## Play the proof

Open **Beat-the-Ask-Devnet.html** or **record/Afterglow-Devnet.html** in the extracted demo. The store also serves [the devnet player](http://127.0.0.1:4173/devnet.html). **Replay · 32 sec** follows both guests. **Beat 86 cr** lets you race the actual buyer offline. Switch between **Market**, **Pass**, **If solo** and **Duet** at the same point in the track. The solo version reuses the buyer’s performance and removes the helper’s part. Its price is hypothetical.

To hear the financial effect first, open **index.html** in the extracted demo and choose **Hear 96 → 86 cr**. The helper's guitar enters after four seconds. In the [full song](http://127.0.0.1:4173/devnet.html#full), go to 1:36 and mute the guitar. This changes the mix and the displayed comparison, with no new transaction.

Choose **Inspect** to pause on a signed tap. Switch between the helper and buyer or select any of the 32 beats. Expand **Transaction & signatures** for the rollup transaction ID, guest public key and signed input. **Operator time** is the `rpcMs` in the signed receipt, measured from signing to the confirmed rollup response. It excludes Solana finality. **Play from here** resumes from the selected beat. Explorer opens only when you follow a link.

Two scripted guests played a pinned 32-price SOL archive. The helper scored 40/64 and left half the discount. With the same score of 32/64, the buyer would have paid 96 alone. The pass saved them another 10 and earned the helper 1. The buyer received the record’s ownership claim. Its single [SPL unit](https://explorer.solana.com/address/5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC?cluster=devnet) remained in program custody. A listening copy carries the performance and the sale history.

### The slowest tap

Open [the recorded evidence](http://127.0.0.1:4173/devnet.html#proof) in a running shop or expand **158 signatures checked offline** in the standalone file. Select **Inspect slowest**. The helper's K on beat 22 scored 2/2 at +15 ms. From operator signing to the confirmed response on MagicBlock Asia, that transaction took 308.78 ms. The median over all 64 taps was 36.93 ms and p95 was 99.16 ms. The 500 ms beat is a useful scale. Confirmation time is separate from input accuracy, browser delay and Solana finality. [Reproduce from the signed measurements](EVIDENCE.md#reproduce-the-numbers).

The buyer moved from 384 to 298 test credits. The seller moved from 100 to 185 and the helper from 384 to 385. Deposits and the balance total both stayed at 868. That was the first purchase. On 20 December the same scripted guests continued the sale on the same mint.

## What landed on Solana

The deployment, both delegations, token preparation and three commits below were finalized without errors on 19 December 2026. The game processed the 64 signed taps on MagicBlock’s Ephemeral Rollup. The base commits carry the resulting state. Explorer does not list each tap as a separate base transaction.

| Explorer transaction | Devnet slot | What happened |
| --- | ---: | --- |
| [Program deployment](https://explorer.solana.com/tx/54GWxQHeY1azYA6AqzeyPFYyoKC36EjoifQhgNPoRa7jP2FHY1N93HB2YvtZnTR6tvB2GpHf5dfC5GaVgjYgaPqR?cluster=devnet) | 534,759,536 | Loader v3 installed the sBPF v3 executable. |
| [Market delegation](https://explorer.solana.com/tx/64uARkgaZp8TJAVY8P6NCsSVqTypbSWWCJLV4YzNSrE4sorJnaGQ6BsqDcmvRNQph4T8ZpCqCzW4AgxYVZWiX6Nj?cluster=devnet) | 534,759,654 | The program delegated the credit ledger to MagicBlock Asia. |
| [Mint and custody](https://explorer.solana.com/tx/497EudgWrzqTGg6xS77jcqCA3RwVJURu6vgzr9qrq9ZkumT2xWfpJSSsiniWx2UptkZDGGTHQqJ9ai1JQcKWbp4a?cluster=devnet) | 534,759,661 | One SPL unit was minted into the record’s custody account. |
| [Record delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) | 534,759,665 | Beat the Ask invoked the MagicBlock delegation program for this record. |
| [Pressing](https://explorer.solana.com/tx/5eFAkRdDYDguZNqd6Bf6as1S33H5DTHoo7Cv8YrmMXuoAHv1zFRpYaZkvqpcZF8yWjgLUKB6xgVccMo6Zy1kEpHM?cluster=devnet) | 534,759,674 | Afterglow was listed at 128 test credits with a floor of 64. |
| [Pass](https://explorer.solana.com/tx/4J4ohAedXYwwqqVx6YRgpmcRnyJPdUHMSzNK3q9AT27n19zpxncbKFBVxGEoRaBn422dCheij8dmbKMaNFspfWbW?cluster=devnet) | 534,760,132 | The helper earned an 88-credit offer and passed 20 credits of the discount. |
| [Sale settlement](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) | 534,760,220 | The buyer paid 86 credits. The seller received 85 and the helper received 1. |

## Same mint, second sale

Open [Follow the record](http://127.0.0.1:4173/demo/#ownership) or [Listen after resale](http://127.0.0.1:4173/devnet.html?take=resale). In a downloaded copy, open the demo’s ownership section. The buyer withdrew the token, sent it to the helper’s wallet and bought it back after the helper deposited and relisted it. The second purchase added no notes and paid the new seller 120 practice credits. Final balances were 178 for the buyer, 505 for the helper and 185 for the original seller. They still sum to 868. The single unit returned to escrow and the buyer held the claim at the final recorded slot.

| Continuation on Solana devnet | Base slot | What changed |
| --- | ---: | --- |
| [Release to Solana](https://explorer.solana.com/tx/5LUjD76cvSwKYmHXAMvy6TEc3UsP4UiSVPPzMUeiKc5xG4q3SqaGGbK2FRXeYyS5GV84CFiv4mNkVW3xPfvf2ih9?cluster=devnet) | 535,069,284 | The validator committed the record and released its delegation for withdrawal. |
| [Withdraw](https://explorer.solana.com/tx/5ruj3Wo3mcwr2SZLURzojWL3VSnyUAnN7R6gooU8GmHWvgwPydCX4GK5KFuTtgpPWftZ1M7ja36yokSXDnesv9r5?cluster=devnet) | 535,069,290 | The buyer moved one unit from escrow to their token account. |
| [Wallet transfer](https://explorer.solana.com/tx/4PZr3AmSdNVHCvpMA2VMUr9GQsTRenKqPC33cAfb8Rw2YRHbaF3WacSmyf9rzo4eEW1hnVegJC2ekwxVFjx7akVy?cluster=devnet) | 535,069,294 | The buyer sent the unit to the helper with SPL TransferChecked. |
| [Return](https://explorer.solana.com/tx/5SGwM64XYQjqxR2gqPmt6T2SRWoiyAjJoPJfhog7M9pLQxxhh7oHcCUYmyfYkgxJ6uz7BFtqzKBk44qxLercuN2p?cluster=devnet) | 535,069,298 | The helper deposited the unit. Their store claim took effect. |
| [Delegate again](https://explorer.solana.com/tx/4PwkXDQ65tryHcKKtHvS9nD2ehMEeX8amr8UC51Ls8W3M2PpfeXYFC5hkVZKRUe7RuKrpeizeSbGPBzpR6JeVQQ7?cluster=devnet) | 535,069,344 | The same record PDA returned to MagicBlock Asia. |
| [New listing](https://explorer.solana.com/tx/EktCG9XzgzrvhF8rh1dEzkvcD8XUCnsnsrgLRntxq7mTiQCKdSM9bXQG84DSzzmqaY4Di7VRraFUb5kAAB7yaZ1?cluster=devnet) | 535,069,354 | The validator committed a 120 credit ask and a 56 credit floor. |
| [Resale settlement](https://explorer.solana.com/tx/2e6pHRxTTe92bqivkV9UQovnVLRcvW2jB7PX39tueez5RuyS23zwaKJGb2tSY79pdsLxbmRmYkAEVbD5opeDKHiL?cluster=devnet) | 535,069,360 | The original buyer paid 120 directly. Both parts survived. |

The [eight receipts](../assets/devnet-ownership.json) give six snapshots from purchase through resale. At every step, both guest performances and the Side B MIDI digest match. The digest is `e89c31bbee8607c3f57dd0f66a18b1b93d3b1682da7dad476aff9b06e2591766`. A listener can replay both prices from **Beat-the-Ask-Afterglow.png** in the player. The QR leads to unsigned practice at the original 108 credit starting price. The 86 credit target comes from the performance that wrote the duet.

| Public identifier | Address |
| --- | --- |
| Program | [`5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP`](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet) |
| Market | [`5hsD9aQh76TpsJ3vRQJozVA1dKRKUJb2fWHcCrVzym8j`](https://explorer.solana.com/address/5hsD9aQh76TpsJ3vRQJozVA1dKRKUJb2fWHcCrVzym8j?cluster=devnet) |
| Record | [`4niy4RLvJYHkysbwhNhSxph7dYo6R99vSWYxcUBfDPDR`](https://explorer.solana.com/address/4niy4RLvJYHkysbwhNhSxph7dYo6R99vSWYxcUBfDPDR?cluster=devnet) |
| Mint | [`5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC`](https://explorer.solana.com/address/5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC?cluster=devnet) |
| Operator and upgrade authority at deployment | `F38GZHdmP8QETWyBgLs4zUVbE45BofxPPxs5wb6fBSg3` |
| MagicBlock Asia validator | `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` |
| Helper | `2yxssmmKAbFAcf3iAndrzLF65EPXacLuRZZr7p8azV9o` |
| Buyer | `Hs436pih4XnTtxACqvRa7pW8m367dpMYunqRNxTCrtia` |

## Reproduce the checks

After `npm ci`, run these from the source package. None of the commands need a key, a funded wallet or a new broadcast.

```sh
npm run inspect -- assets/devnet-proof.json
npm run inspect -- assets/devnet-ownership.json
npm run devnet:verify
```

The first command works offline. It checks 158 signatures across three linked receipts, including the validator’s commits. It replays the signed instructions in a fresh MagicSVM instance for each receipt using [the devnet build](../program/beat_the_ask_v3.so). It compares the resulting account bytes, both scores, the price and the split. The compute figures are local measurements. Public validators and MagicSVM 0.3.1 meter the same instructions differently.

The second offline check continues through five more receipts. It adds 41 signature checks and 10 SBF transactions to the initial 158 checks and 72 transactions. The full path has 199 signature checks and 82 transaction replays. A setup signature may be checked in several receipts.

The last command uses public RPCs. It checked 14 finalized Solana transactions and 77 finalized MagicBlock Asia transactions. The original run accounts for seven base and 72 rollup transactions. The continuation adds seven base and five rollup transactions. The check covers the 400,080 program bytes, delegations and inner instructions, SPL token balance changes, signed validator commits, market and record bytes, mint supply and final escrow. A later account change, unavailable RPC history or a devnet reset can prevent this check. The [saved receipts](../assets/devnet-proof.json) remain available for offline replay.

The deployed image has SHA-256 `d9278efd33f51f8a64a86e9a5a97a27a27395a2b2a349ff32766582c3a35ee4c`. Build it with `npm run build:devnet` using the pinned toolchain. The original local examples use a separate sBPF v0 build of the same Rust source. Use `npm run compare` to check those two local takes.

The operator supplied timestamps. These records establish a scripted technical demonstration using test credits and test SOL. They cannot establish human play, production readiness or continuing ownership. The store and arcade still run locally. This test did not publish the website, use mainnet or submit an entry.
