# Beat the Ask · submission draft

Prepared for [Solana Blitz v11](https://luma.com/9psgd8hp) and the [MagicBlock submission form](https://build.magicblock.app/?stage=blitz#submit). The devnet proof is public. The website, source and demo are packaged locally. No entry has been submitted.

## Project name

Beat the Ask

## Description

In Beat the Ask, the person who walks away from a sale can still end up on the record. A seller sets a price and a floor. Play a 16-second melody made from market prices. Buy at your new price or leave a lower starting price for the next listener. Only the strongest pass stays. If your part saves them credits, you can earn a share. Your performances become a 2:08 duet.

Try Afterglow. The buyer plays grand piano. Four seconds in, the first player's guitar joins. That same buyer would have paid 96 credits alone. With the guitar player's help they paid 86. The seller got 85 and the first player got one.

Two scripted guests signed 64 taps on MagicBlock's Ephemeral Rollup. A Solana program graded each attempt and settled the purchase, balances and ownership claim together. The buyer withdrew one SPL token and sent it to the guitarist, who deposited it and sold it again for 120. Both players can keep a playable copy, mute each other, save the music or challenge a friend offline.

## Short description

Play a record's price down in 16 seconds. Lower the price for another listener and leave your guitar on their duet. MagicBlock grades each signed tap. Solana settles the sale of one copy.

## Suggested categories

Games, Consumer, Social.

## Additional information

Select **Hear 96 → 86 cr**, switch the guitar off and back on, then choose **Play for less** to try the shop. The offline ZIP offers **Practice · 86 cr** to race the recorded buyer. The player checks 158 signatures from a scripted Solana devnet sale. All 64 tap confirmations in that run came back within a 500 ms beat. The operator measured 36.93 ms median and 308.78 ms worst from signing to rollup confirmation. The operator also supplies input time. All amounts are test credits.

Follow the same mint on Solana devnet through withdrawal, a wallet transfer, a second MagicBlock delegation and resale. Both performances survive. A playable QR card opens a practice race. Run `npm run evidence` to replay six distinct duet sales and two transfer histories. `npm run devnet:verify` checks public history, program bytes and custody. [Evidence and measurement limits](EVIDENCE.md).

## Publication status

The [official form](https://build.magicblock.app/?stage=blitz#submit) asks for public evidence as well as the entrant’s details. The materials below are ready for a publication decision.

| Field | Local material | Public status |
| --- | --- | --- |
| Project website | The shop at `/` and optional demo at `/demo/`. The hosted demo links to the playable shop. | Pending an accessible HTTPS deployment and a check in a fresh browser. |
| GitHub project repository | **Beat-the-Ask-source.zip** includes the program, sources, tests, documentation, signed examples and build instructions. | Pending an accessible repository. Publish the extracted source distribution only. |
| Pitch and demo | **Beat-the-Ask.zip** contains a bilingual interactive demo, eight playable records in **Arcade.html**, signed examples, challenges, WAVs and MIDI. A one-page pitch is available in English and Indonesian. | Pending a viewing link accessible without a team login. |
| Explorer integration proof | [All transactions and verification commands](DEVNET.md) | **[Use this record delegation](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet)**. The [sale commit](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) shows the subsequent settlement. |
| On-chain addresses, optional | Program ID `5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP` | [Deployed program](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet). Its two delegations are verified on devnet. |

The entrant supplies their identity, role and prize wallet in the official form. Add collaborators only with the intended edit access. Confirm that the live event selector offers Blitz v11 and check the cutoff before sending. The project operator is a test identity. Keep its private files out of every distribution.

## Evidence before publication

1. Open the final website and demo in a fresh browser, test play and replay, then check the English and Indonesian interface.
2. Extract the source ZIP, verify **SHA256SUMS**, run `npm ci`, `npm test`, `npm run inspect` and `npm run compare`. Use `npm run test:validator` to exercise the local base validator and ER independently.
3. Run `npm run evidence`, then `npm run devnet:verify` and check the [saved links](DEVNET.md) on the devnet cluster. A devnet reset or a later state change can affect the live result.
4. Recheck the program, public URLs, signer permissions and any additional event requirements. Keep development keys, local stores and private logs out of the repository.

[Pitch notes](PITCH.md) · [Trust and protocol](PROTOCOL.md) · [Indonesian guide](PANDUAN.md)
