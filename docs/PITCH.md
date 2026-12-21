# Beat the Ask

**What if the person who walked away from a sale ended up on the record?**

## The pitch

A preview usually ends when the listener leaves the shop. Here, someone who walks away can leave part of a song behind. A later buyer hears that part, gets a better price, and can reward the first player without ever meeting them.

Each record starts with 32 observations of BTC, ETH or SOL. Their movement shapes the playable melody. The seller sets an ask and a minimum. Each player has 16 seconds to hit four shapes on the beat. The performance changes the offer and writes a second melody. Take the deal or pass a strong score forward. There is no entry fee, position to liquidate or cash prize.

The first listener in **Afterglow** earns a price of 88 credits on a 128-credit record, then passes. The next listener starts at 108, earns 32 points and pays 86. The first listener contributed 10 credits of extra savings and gets one. The seller gets 85, and the buyer gets the only copy. Listen to the grand piano, bring in the guitar, and hear both players together on a 2:08 record.

Two separate local takes used the same 64 keys and market recording. A late K on beat 16 changed one grade and the buyer paid 86.25 instead of 86. Run `npm run compare` to replay the two sales and check the 316 signatures. Each recording uses a fresh local store with a distinct mint.

## Why this uses Solana and MagicBlock

Solana keeps the ownership and payment rules. MagicBlock runs the game program in a fast session where it scores taps while the song plays. Two scripted guests completed the 86-credit sale on [Solana devnet](DEVNET.md). The store and offline challenge use test credits and need no external wallet.

Each 500 ms beat can change the amount someone else pays. Its score, price, beneficiary and ownership must agree. A guest signs each press. The Solana program running on a MagicBlock Ephemeral Rollup grades it and keeps the first attempt per note. Both the listing and the market are delegated. A single sale instruction enforces the seller's minimum, debits the buyer, credits the seller and helper, and changes ownership. Both accounts are committed back to the base layer.

One SPL unit sits in escrow. Its owner can withdraw it to a guest wallet, transfer it or deposit it for resale. A listening copy travels freely. A playable PNG can carry the music and signed history to another listener who can play against the buyer offline. Copying a file cannot transfer the SPL unit.

## A one-minute walkthrough

1. **0–10 seconds.** Open the [public demo](https://beat-the-ask.vercel.app/?lang=en), the shop's **/demo/** page or the extracted **index.html**. Select **EN**. Click **Hear 96 → 86 cr**. Choose **Players only**. Let the first four seconds play. “The buyer played the piano. Hear the guitar? That player walked away. They just saved the buyer ten credits.”
2. **10–20 seconds.** Switch between **If solo** and **Duet sale**. “Same buyer, same notes. They would pay 96 on their own. The actual sale was 86. The first player earned one and the seller got 85.”
3. **20–34 seconds.** Press **Esc** and select **MagicBlock devnet** above the play button. Point to **One beat**. “Two scripted players signed 64 taps on devnet. For all 64, MagicBlock confirmation took less than one 500 millisecond beat. The operator measured a median of 36.93 milliseconds.”
4. **34–46 seconds.** Choose **Inspect tap**, then **Play from here**. “This K was 15 milliseconds late and scored two points. Confirmation took almost 309 milliseconds, the longest in the run. Watch the offer drop.”
5. **46–55 seconds.** Go back and choose **Follow the token** above the chart. Select **Withdraw**, **Send**, **Return**, **List** and **Resell**. “Follow this token on Solana devnet. The guitarist received it and sold it back for 120. Same duet.”
6. **55–60 seconds.** On the public demo, choose **Multiplayer shop**, then **Play for less**. On the shop's **/demo/** page, choose **Play for less** directly. “Would you buy or leave your part for the next player?” Hand over the keyboard. With only the ZIP, choose **Practice · 86 cr** and ask the judge to beat the buyer.

Use test credits throughout. If short on time, stop after the first switch and hand over the keyboard. [Measurements and limits](EVIDENCE.md) give the exact definitions and sample sizes.

## Alternate demos

**For one quick action**, open **Play one note**. Count the pulse and tap K on four. Slide between 166 ms late and 45 ms early. The buyer never changes a note. A different player saves them 0.25 credits. **Verify both takes** opens those two local sales at beat 16.

**For a live performance**, open **Arcade.html** from the demo ZIP. Pick a record and choose **Play duet**. Take the first 16 seconds, pass the keyboard to a judge for the second turn, then switch between Side A and Side B. Point out the shared discount and the two audible parts. The arcade lets anyone rehearse offline. Use the recorded sale to show the actual local validator receipts.

For a direct contest, try **Play solo**, then choose **Race this take**. The next player faces the timing you just recorded. Both offers start from the same price and the crown follows the lower one.

Open the offline kit and select **Verify both takes**. Read the number in the **Offer** column. Press **Hear the timing**. The high clicks count out the pulse. Listen to how late the lower sound lands on the first take. Then select **Buyer** and move to beat 32. The buyer played the same keys, yet paid 0.25 credits less on the second take. The changed input belonged to someone who walked away.

Choose **Beat 86 cr** and play the buyer’s part. Pause your race replay and scrub the chart. The solid line shows your offer. The dashed line shows the buyer’s. Lower wins. Save a challenge PNG after scoring a hit. Drop that file into another player to pass on the challenge without changing the purchase.

## Live store demo

1. On **Afterglow**, tap the blue key on the turntable and choose **Prices**. Pause and drag the vinyl to a SOL price. Point out its note and matching shape. Choose **Play for less**, then hit D F J K on the white line. Watch the offer and listen for the response.
2. Preview **Piano** and **Guitar**. Choose **Pass it on** to leave the guitar behind. Open the other guest, play, buy and compare Side A and Side B. Point to the 85 + 1 split in the included example.
3. Return to the first guest. Open **My records → Sales you helped** and listen to the sale. Solo the buyer and the helper. Either performer can keep the song. The buyer can withdraw the single SPL unit.
4. Open the sale receipt. Run `npm run inspect` in the source directory to replay the signed example through the bundled program. For a new local recording, pass the file and its store public key as arguments.

## Demos to try

- **Market floor** opens a second guest tab for live spectating in a quiet shop. Play in the first, watch the confirmed score and offer move in the second, then hand over a pass. After a purchase the first guest can hear their part from the notification. **Record story** preserves earlier versions.
- **One more beat** auditions one improvement without changing a price or receipt. **Share playable card** lets a judge race the same notes from the arcade. The included image under **record/Afterglow-Devnet-Card.png** carries a practice QR and a signed copy of both purchases.

- **How 128 became 86** lets you move between the market, first player, buyer alone and duet without losing your position. Compare the 96-credit solo estimate with the 86-credit sale. On the devnet recording, use **Inspect** to see a signed tap and the corresponding MagicBlock transaction.
- **Inside the game** opens eight captures of the shop, devnet player and practice replay. Use the arrow keys or swipe to move between them.
- **Trace every beat** verifies both examples on the device. Choose **Hear the timing** to compare the two K presses against the same beat.
- **Play duet** supports a handoff between devices. Choose **Share my part** to copy a link or code, or save a playable PNG. On a second device open the link, paste the code into **My takes → Open code** or choose **My takes → Open PNG → Add part**. Send the original file to preserve its notes.

**When a reply gets lost.** If a judge asks what happens when a sale succeeds but the answer gets lost, show the [recovery test](EVIDENCE.md#the-purchase-succeeded-and-its-reply-disappeared). The browser checks the exact signed purchase and shows one receipt. Four completed trials produced one charge apiece. To show the price feed instead, open **Daybreak**. Drag a price to hear how a move of less than one cent still generates a melody.

## Evidence and limits

For a new audience, use the [first-time player protocol](PLAYTEST.md). Keep voluntary retries separate from prompted demonstrations.

The [two devnet sales](DEVNET.md) use two scripted guests and test credits. The two timing comparisons use separate local validator sessions. The default store uses MagicSVM. The operator supplies the clock and initial state. A verified recording cannot establish human skill. No mainnet funds are involved.

[Submission draft](SUBMISSION.md) · [Reproduce the demo](RUNNING.md) · [Protocol and verifier](PROTOCOL.md) · [Production credits](CREDITS.md)
