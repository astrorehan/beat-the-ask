# Running the project

The main game, the public-price reader and the optional validator rehearsal have separate lifecycles. Run the commands from the project root. The store is for test assets only.

## Public demo on Vercel

Open the [demo](https://beat-the-ask.vercel.app/), [practice arcade](https://beat-the-ask.vercel.app/arcade.html) or [devnet replay](https://beat-the-ask.vercel.app/devnet.html). The public site serves static files. Practice rounds do not submit transactions. The [multiplayer shop](https://beat-the-ask.astro.ai.id/) runs separately on a VPS with a persistent Docker volume.

Vercel listens for pushes to `main` on [GitHub](https://github.com/astrorehan/beat-the-ask). Each push runs `npm ci --include=dev` and `npm run build:site`. The build regenerates the signed examples, audio files, demo and arcade. Vercel publishes only `dist/site`. Check the production deployment against the Git commit before sharing the site.

To reproduce the site on Linux x86-64, run `npm ci`, `npx playwright install --with-deps chromium`, then `npm run build:site`. Run `npm run test:site` before other suites rebuild `dist`. Serve `dist/site` at the root of the domain. The Vercel build uses bundled Chromium.

## Production shop

The [GitHub Actions workflow](../.github/workflows/shop.yml) builds the Linux amd64 image on pushes to `main` that affect the shop. It runs the HTTP tests and starts the container under the production limits. The rolling `shop-vps` prerelease carries the tested image. The asset label holds the source commit.

The [updater](../deploy/update.sh) checks GitHub every five minutes. It verifies the asset digest and image revision, waits for the health check and restores the previous image if startup fails. A new shop image briefly interrupts active rounds. The updater leaves the named volume in place. It keeps one previous image after a successful update.

The [Compose file](../deploy/docker-compose.yml) and [systemd slice](../deploy/btask.slice) cap the shared shop and updater at 0.5 vCPU and 300,000,000 bytes of memory with no swap. The host runs Docker and Caddy separately. Caddy forwards HTTPS and event streams on the private Docker network. The shop streams files from disk. The Docker build prepares compressed copies. The public shop limits concurrent event streams to 32 and applies a request limit per client IP.

Check `systemctl list-timers btask-update.timer`, `journalctl -u btask-update.service` and [shop health](https://beat-the-ask.astro.ai.id/api/health). Configuration changes under `deploy/` require a separate installation on the server. The VPS never downloads a script to execute from a release. Keep the private data volume out of Git. Stop the writer before backing up the entire volume.

## Standard shop

Use Node.js 22.18+ and npm. Linux x86-64 with Node 22.23.5 was used for verification. MagicSVM ships native packages for Linux and macOS. On a Windows machine use WSL2 or a Linux container.

```sh
npm ci
npm start
```

Visit [the shop](http://127.0.0.1:4173/). Pressing a record or buying for the first time enrolls your guest. A second browser profile or [Guest 2](http://127.0.0.1:4173/?guest=2&record=1) uses a separate signing key. Both views receive events from the same market. If you want a fresh store, point `BTA_STORE` at a new private directory.

| Setting | Default | Purpose |
| --- | --- | --- |
| `HOST` and `PORT` | `127.0.0.1` and `4173` | Bind address and TCP port |
| `BTA_STORE` | `.local/beat-the-ask/shop` | Private operator, snapshots, journal, receipts and writer lock |
| `BTA_OFFLINE=1` | Disabled | No external price subscription. Use the archived cuts. |
| `BTA_PREBUILT=1` | Disabled | Read the existing `dist/`. Run `npm run build` before using it. |
| `BTA_DEMO` | Unset | Optional path to an extracted demo folder. Serve the interactive comparison, arcade, signed examples and audio at `/demo/`. |
| `BTA_ORIGIN` | Unset | An optional exact HTTPS website origin with no path. Keep it unset for localhost. |

The local shop connects to the price stream only when a listener is present. Keep the shop open until it receives 32 synchronized price updates. If the counter stays at zero, check the network and synchronize the host clock. The [price reader](../server/feeds.mjs) rejects timestamps more than 350 ms ahead of the host clock or more than two seconds behind it.

Startup without an external connection works with dependencies installed. A warning about falling back to pure JavaScript bigint is expected if the optional native binding is absent. Some Node versions also warn that SQLite is experimental. A [SQLite exclusive transaction](https://www.sqlite.org/lang_transaction.html) protects the single journal writer, including across process crashes. No game data is written to the lock database.

The signing key in the browser belongs to its origin. Swapping between `localhost`, `127.0.0.1`, a different port or a different site may show another guest. To resume an existing room use its original browser origin and store directory. Back up the private volume as a unit after stopping the process. Never expose that directory or copy it into a release.

## Turntable controls

In both the store and arcade, press **Preview** or tap the turntable. During a preview, drag the disc horizontally to seek and swipe the sleeve to browse. The silver slider sets the same volume as the sound settings. The mute knob preserves the previous volume. The control below the deck and the waveform offer keyboard access. Focus a slider and use the arrow keys or Home and End. Start a round with the main play button. Key presses during a round use D, F, J and K.

Select **Full song · 2:08** on any house record or a freshly pressed cut. In a verified duet, click **1:36 Duet** and toggle the guitar or piano. **Save WAV** exports the selected parts as a 24,576,044-byte stereo file. Short WAV, MIDI and the signed HTML listening copy remain available under **Download music**. The archived 16-second round always has 32 playable beats.

The [rendered hardware](CREDITS.md#turntable-keys-and-tokens) ships with each build. Offline players resolve the embedded images to local object URLs once per document. They need no network connection or graphics installation.

## Offline arcade and interactive demo

For a four-second introduction, extract the whole **Beat-the-Ask.zip**, open **index.html** and click **Hear 96 → 86 cr**. The buyer's grand piano plays first. The first player's guitar joins at four seconds. The two offers use the same piano take. Choose **Players only** to mute the backing track and market melody while the other parts continue. Use **Verify on Solana** for the recorded sale. [See all measurements](EVIDENCE.md).

For a direct link to the signed sale, open **Beat-the-Ask-Devnet.html** or **record/Afterglow-Devnet.html**. It plays one signed public test sale without a wallet or a live connection. In the demo choose **Inspect tap** or open [the slowest rollup confirmation](http://127.0.0.1:4173/devnet.html#slowest) to hear the helper’s K on beat 22. Use **Delegation** or **Settlement** to inspect transactions in Solana Explorer. Those links need a network connection. The shop serves the same recording at [/devnet.html](http://127.0.0.1:4173/devnet.html).

For a two-tab store demo, choose **Market floor → Watch in Guest 2 tab** when there is an available listing and no current session. The second tab reads the event stream without signing a transaction. Play in the first tab and pass the discount. A watcher can start from the handoff or choose **Take turn** in the market panel. The first guest can hear the final result from the sale alert. **Record story** shows signed changes per mint.

To try the practice card, open **My takes → Open code → Read QR image** in the arcade. Select **record/Afterglow-Devnet-Card.png** from the demo. A local or downloaded card uses a code. A supported public HTTPS location uses a direct practice URL. The shop can also share a link to the current listing, which may change or sell.

The demo’s **Play one note** opens a practice version of the two local takes. Start the count, then tap the pad or press K on four. Alternatively, drag the key or focus the slider and use the arrows. A perfect hit saves the buyer another 0.25 credits. Select **Verify both takes** to inspect the signed local recordings. The [English](http://127.0.0.1:4173/demo/#beat-16) and [Indonesian](http://127.0.0.1:4173/demo/?lang=id#beat-16) links open the exercise directly when the demo is mounted.

Extract **Beat-the-Ask.zip** and open **index.html** in a desktop browser. Select **EN** or **ID** for the demo. Press D, F, J or K to hear a note, then select a price under **How 128 became 86**. Switch from **If buyer played solo** to **Duet** at the same beat to compare 96 hypothetical credits with the actual 86. Choose **Practice · 86 cr** to race the recorded buyer or **Practice duet** to play the second part. If a phone previews HTML as text, use the hosted demo below.

The demo's [ownership section](http://127.0.0.1:4173/demo/#ownership) follows the public devnet mint. Inspect each step, then select **Listen after resale**. The original 86-credit purchase cut the duet. The later 120-credit buyer kept both parts. The eight-receipt public history is **record/devnet-ownership.json**. The local two-validator replay is **record/ownership.json**. Open **record/Daybreak.html#prices** in a mounted copy, or open **Beat-the-Ask-Daybreak.html** directly and expand **Why this key?**. Daybreak uses local execution and fresh price data.

In the shop, [the arcade](http://127.0.0.1:4173/arcade.html) is included in a normal build. It works without the optional demo mount or an available listing. **Practice solo** opens a solo practice round. **Practice duet** starts at 108 credits with a copy of the local Afterglow helper’s part. **Verify on Solana** opens the separate devnet recording. **Inspect** on that replay opens the signed key and MagicBlock transaction at the current beat.

**Play all 8 records** opens **Arcade.html**, which also works on its own. At `/demo/`, **Play for less** opens the first available listing's ready card. **Start · 16 sec** reserves a turn. Visiting the link alone leaves the ledger untouched. The shop keeps an existing reservation visible and offers practice if no listing is open. **Downloads** still offers the arcade. Solo and duet offers are unsigned and remain in the tab. Choose **Save playable PNG** to keep a take. A friend can open the original file in **My takes** and choose **Add part** on a first part or **Race** to compete. Export WAV or MIDI to keep the music. A signed shop PNG opens separately in **My records** or a trusted listening copy.

To share a practice take, choose **Share my part**, **Share Side B** or **Share duet** after a hit. Send a playable link or paste a code into **My takes → Open code** in the recipient’s own arcade. Localhost links only open on the same machine, but the arcade can read their codes on another device. The receiver needs the same arcade edition. The shop’s record links still open the real listing. Repriced or custom records that do not match the arcade catalog can be shared as signed PNGs and listening copies.

Each distribution includes its own **SHA256SUMS**. From each extracted directory on Linux, run `sha256sum --quiet -c SHA256SUMS` to check for damaged files. File checksums alone cannot establish who produced a ZIP.

With both ZIPs extracted side by side, run the following commands inside **Beat-the-Ask-source** after `npm ci`.

```sh
BTA_DEMO=../Beat-the-Ask npm start
```

Open [the shop](http://127.0.0.1:4173/), [the interactive demo](http://127.0.0.1:4173/demo/) or [the Indonesian edition](http://127.0.0.1:4173/demo/?lang=id). The mount checks the allowlist, SHA-256 manifest and embedded scripts at startup. A changed or incomplete demo stops startup. The demo opens with embedded previews. The full gallery images are loaded when selected. The four short WAVs attach on play and support range requests. Keep the **gallery/** and **record/** directories in place. The mounted store and arcade load full-length music only after selection. Restart to load another kit. Omit `BTA_DEMO` to run only the shop.

To generate the release from an extracted **Beat-the-Ask-source** directory, use Node, the locked npm dependencies, Playwright Chromium and Python 3.9+. The project includes artwork, thumbnails, instrument samples, mixed backing tracks and signed inputs. The original recording sessions are not needed to run or rebuild the app.

```sh
npx playwright install chromium
npm run release
npm run test:showroom
npm run test:hosted
```

The build creates **showcase/**. The **release/** folder contains both ZIPs, the standalone Arcade, Beat-86, the devnet player, Daybreak, signed evidence, two A4 sheets, a quick guide and checksums. Use `BTA_DEMO=showcase npm start` to open the demo alongside the shop. The tests default to **showcase/**. To test an extracted ZIP, set `BTA_KIT=../Beat-the-Ask`. With all three engines installed, set `BTA_KIT_ENGINES=chromium,firefox,webkit`. On Linux, use an audio output and the required system libraries.

## Container

The [multi-stage Docker build](https://docs.docker.com/build/building/multi-stage/) uses the pinned Node image, builds the static files and runs as an unprivileged user with production dependencies. Compose binds the host port only on loopback, mounts a named volume at `/data` and sets the root filesystem read-only.

```sh
docker compose up --build -d
docker compose ps
docker compose logs --tail 20 shop
docker compose down
```

`docker compose down` retains the named volume. To run alongside a direct Node process choose another host port, for example `BTA_PORT=4190 docker compose up --build -d`. This is a separate store. Docker first-run installation needs access to Docker Hub and the npm registry.

To include the interactive demo in the same installation, extract both ZIPs side by side and run this command inside **Beat-the-Ask-source**.

```sh
BTA_KIT=../Beat-the-Ask docker compose -f compose.yaml -f compose.demo.yaml up --build -d
```

The optional override mounts the demo directory read-only at `/demo`. Use a dedicated public demo folder. To mount the generated **showcase/**, omit `BTA_KIT`. The store and demo then share [one address](http://127.0.0.1:4173/demo/).

For a private judging installation behind a reverse proxy, use a dedicated HTTPS origin in `BTA_ORIGIN` and preserve the frontend Host header. Forward `/api/events` with streaming response buffering and caching disabled. Use a single instance and a persistent local disk. Keep the upstream port, local RPC endpoints and operator directory private. Place authentication and request limits in front of a shared room. The shop is a prototype with funded test guests and finite capacity. It is unsuitable for open, real-value commerce.

`GET /api/health` returns the cluster label and number of records. `GET /api/state` returns a public snapshot. `GET /api/events` provides updates. Receipts are readable under `/api/receipts/<signature>`. Guest signing and proposal checks happen inside the browser. The Node service retains the operator key only.

## Rehearse with two validators

```sh
npm run test:validator
npm run start:validator
```

Use Linux x86-64 with curl and tar. Ubuntu 24.04 passed the two-validator test. Debian 12 can run the shop, but its default glibc and libstdc++ are too old for MagicBlock Ephemeral Validator 1.1.1. The first run installs [Surfpool 1.11.0](https://github.com/solana-foundation/surfpool/releases/tag/v1.11.0) with a SHA-256 check and the [MagicBlock Ephemeral Validator](https://www.npmjs.com/package/@magicblock-labs/ephemeral-validator) 1.1.1 with a separate npm lockfile. These tools and their logs live under `.local/beat-the-ask/validator/`. Run one validator rehearsal at a time.

This path starts disposable local processes, sets up the delegation program and SBF executable, and checks writes on both RPCs. It uses the archive with fresh guest and store identities. No previous store state is needed. `test:validator` takes about one minute on the reference machine and checks token and credit transfers as well as the duet. Press Ctrl+C to stop an interactive rehearsal.

Use `npm run test:deployment` only in the maintainer workspace. It needs the original program signer and uses [Agave 4.5.0](https://github.com/anza-xyz/agave/releases/tag/v4.5.0) to perform a fresh loader deployment on a local Surfpool instance. That signer is intentionally absent from the source distribution. The included Afterglow sample came from this path. The two-validator test above works without the signer.

To play the entire sale through two browser tabs on those validators, install Chromium with `npx playwright install chromium` and run `npm run test:duet`. The script uses keyboard and touch input at normal speed. It checks the owner on the base layer, verifies the helper’s download and requests a fresh program replay from the buyer’s tab. For an independent check, run `BTA_DUET_FILE=duet.json npm run test:duet` and then `npm run inspect -- duet.json STORE_PUBLIC_KEY` with the public key printed by the test. Choose a new filename for each run. The JSON contains public performance and receipt data.

To retain a local trial's eight public receipts, run `BTA_CUSTODY_FILE=trial.json npm run test:validator`. Use a new filename, then run `npm run inspect -- trial.json STORE_PUBLIC_KEY` with the printed public key. The verifier replays the two songs, withdrawal, SPL transfer, return, listing and resale and compares the reconstructed MIDI through those transitions.

For a lost response after settlement, run `npm run test:lost-sale`. To capture a fresh read-only price feed after a deliberate socket interruption, run `BTA_LIVE_FILE=fresh.json npm run test:feed-break`. Both use fresh local test identities. The latter uses a public price subscription and a private in-memory MagicSVM. [The fault drills](EVIDENCE.md#failure-drills-on-20-december-2026) describe exactly what to expect.

## One-edition room

The default shop runs in MagicSVM. Its **Devnet proof** link opens the recorded sale and unsigned practice when no room is open. The offline ZIP works without the shop and never activates a live ledger.

During a signed turn, the game shows the latest tap time. The offer shows the median when the browser received the whole turn. After a reconnect, open the signed receipt for the complete sample. **MagicSVM** measures local execution. **MagicBlock ER** measures the operator's time from signing to rollup confirmation. A rehearsal uses local validators. The devnet replay always shows the original recorded times.

Run `npm run room -- --rehearse` with the Linux prerequisites above. Visit [Instant Play](http://127.0.0.1:4174/) and [ER rehearsal](http://127.0.0.1:4174/live.html) on the same loopback origin. Instant Play persists in a separate directory, by default `.local/beat-the-ask/guest-room/`. The ER rehearsal uses a fresh pair of local validators, a new Afterglow mint and independent guest keys. Closing the process discards the rehearsal. The room allows two guest addresses, four starts and one purchase with a confirmed tap. Try passing a discount and switching guests. Open the transaction trail for the delegation, operator confirmation times, signed inputs and base commit. Local receipts have no public Explorer link. Run `npm run test:room` with Chromium for an automated two-player rehearsal.

**Public devnet requires separate authorization.** Only a terminal operator can activate this mode. The following commands are for a later test with explicit permission to broadcast. The shop cannot create the sponsor or choose a network through HTTP.

1. Run `npm run room -- --new-key` to create an isolated room sponsor and ID locally. Use only a fresh address with 0.15 to 0.25 devnet test SOL. This is a project limit for fees, account rents and guest credits. The command never requests funds.
2. Run `npm run room -- --broadcast-devnet ROOM_ID` once, substituting the returned ID. This broadcasts setup immediately after checks of the devnet target, validator, clock, deployed bytes, signer and unused market. The terminal prints a private access code. Keep it out of links, screenshots and logs. Leave `BTA_ORIGIN` unset. The host binds to loopback. No public website is created.
3. Each player must enter the code and acknowledge public signing before joining. Guest keys are separate for each operator and cluster. The room accepts enrollment, turn start, signed taps, release, pass and purchase. It has no withdrawal or transfer interface. After a sale the room becomes read-only. The browser checks transaction signatures and validator commit evidence and links to devnet Explorer. Confirmation time is measured at the operator. Check finality independently in Explorer.
4. A partial start or lost network response can leave public state. An activated ID cannot be restarted. On an ambiguous write check the private transaction journal and receipts under `.local/beat-the-ask/devnet/rooms/ROOM_ID/` and corroborate with the ledger. Do not resend a purchase. The recorded player and its verifier remain pinned to the original demonstration.

## Inspect, build and test

```sh
npm run evidence
npm run inspect
node scripts/pin-archive.mjs
npm test
npm run format:check
npx playwright install chromium
npm run test:browser
npm run test:accessibility
npm run test:network
npm run bench:inputs
```

Run them separately on an otherwise idle machine. Browser tests use throwaway stores. Input grading uses wall-clock time, so a loaded or suspended machine can miss notes. Additional checks are available.

| Command | Checks or generates |
| --- | --- |
| `npm run test:engines` | Mobile-size touch runs on Firefox and WebKit. Install both Playwright engines and required system libraries first. Firefox may require a working audio output. |
| `npm run evidence` | Replay six distinct duet sales, two transfers and direct resales, plus a fresh local pressing. For machine-readable output use `npm run --silent evidence -- --json`. |
| `npm run test:recovery` | Test the exact approved purchase, a missing outgoing request, a missing response and reordered input confirmations under simulated latency. |
| `npm run test:lost-sale` | Real Chromium guests and two local validators. Drop the purchase reply after commit. Optional `BTA_DUET_FILE` saves the public listening copy. |
| `npm run test:feed-break` | Interrupt a public, read-only subscription. Check that fresh and already approved presses are rejected until new quotes arrive. |
| `npm run test:live` | Read-only WebSocket access to the public feed. Waits for 32 usable prices and presses a local record. Requires network access. |
| `npm run devnet:verify` | Read-only check of the [recorded public sale](DEVNET.md) against Solana devnet. No private keys required. |
| `npm run inspect -- assets/devnet-proof.json` | Offline signature checks and byte-for-byte account replay using the bundled sBPF v3 program. |
| `npm run build:devnet` | Rebuilds `program/beat_the_ask_v3.so` from the same locked Rust source with `--arch v3` for public devnet. |
| `npm run build:program` | Rebuilds `program/beat_the_ask.so` with `cargo-build-sbf`, platform tools v1.59, the project lockfile and two jobs. |
| `cargo test --locked --manifest-path program/Cargo.toml --lib -j 2` | Rust unit tests. |
| `npm run showcase` | Writes the signed players, playable sleeve, practice challenge, four WAV/MIDI pairs and receipts under `showcase/record/`. Builds **release/Beat-86.html** from the separate signed browser rehearsal. |
| `npm run showroom` | Builds the bilingual index, gallery and standalone **Arcade.html** using the signed takes, catalog, artwork and current player. |
| `npm run arcade` | Writes the same unsigned practice arcade to **release/Beat-the-Ask-Arcade.html** with all eight house records. Runs without a server, external wallet or ledger. |
| `npm run test:arcade` | Plays a full duet and rematch, saves both parts, rejects a damaged PNG, reloads and checks restored prices, audio, MIDI and player handoff. Set `BTA_ARCADE=../Beat-the-Ask/Arcade.html` for a packaged file. |
| `npm run cover` | Renders the 1920 × 1080 demo cover from the signed sale and game assets using Chromium. Supply `-- path/to/output.webp` to choose another filename. |
| `npm run pitch` | Generates the two single-page A4 pitch PDFs in `release/` with Playwright Chromium. Pass `-- path/to/folder` to save them elsewhere. |
| `npm run test:showroom` | Opens the kit from disk. Tests both languages, keyboard and touch controls, all four mixes, verification, replay, import and challenge without network access. |
| `npm run test:hosted` | Opens the same kit via the optional HTTP mount and follows the path into the shop. |
| `npm run test:site` | Tests both languages in the static build at five screen sizes. Checks the paths to the sale, signed taps and practice without contacting the public shop. Set `BTA_SITE` to test another build directory. |
| `npm run inspect -- <file> [operator]` | Reads a signed player, original signed PNG, edition or ownership JSON and replays the local or pinned devnet receipts. |
| `npm run compare` | Verifies six receipts from two signed sales, checks all 64 key choices and finds the changed grade at beat 16. |
| `npm run verify -- <receipt.json> [operator]` | Checks one local receipt or a pinned devnet receipt, including the SBF replay. |
| `npm run package:source` | Python 3 builds a deterministic, allowlisted ZIP of the sources, examples, bundled program, tests and documentation. |
| `npm run package:demo` | Packages a built kit and source, writes the standalone arcade and verification files, then refreshes checksums. |
| `npm run release` | Rebuilds all demo and release files from source, then checks the two ZIPs and each handout. |
| `npm run test:release` | Verifies the exact archive inventory, checksums, handouts, one-page PDF structure, and the link between the standalone challenge and its signed JSON. |

The sample is tied to program bytes by SHA-256. A different toolchain can produce a different binary from the same source. Rebuild in a separate copy when checking the published sample. The known digest is `63ccb7d9f37263aab9814566c088ea6e343bdbd3194381cb0c29d347f4f97946`. The local RPC operator for the included sale is `AV7KLNimW9fBSGcBSX5ZEGiNgJKbip1wvkVYuC5C8rz2`.

## Public devnet is a separate action

**Both public test sales are complete.** Use `npm run devnet:verify` to recheck them. The [evidence guide](DEVNET.md) includes the deployment, delegation and commit links, the verified program digest, the distinction between network and local compute metering, and the test identities. All keys stay outside the distribution.

The public program uses sBPF v3 under [SIMD-0500](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0500-disable-deployment-of-sbpf-v0-v1-v2.md). The local signed examples retain their original sBPF v0 image. The verifier selects the expected image for each recording and fails on a mismatch. Rebuild only the target under test in a separate checkout if you want to compare its digest.

No web endpoint can deploy the program. Standard startup, rehearsal and local test scripts never submit a transaction to a public validator. The public-price reader uses read-only subscriptions.

`npm run devnet:check` checks Solana's devnet genesis hash, the executable delegation program, the [MagicBlock Asia validator](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/how-to-guide/quickstart), current loader rents and any existing program data. The command uses a public address if one is available. The optional `-- --require-ready` is a fresh-sale preflight. It exits with status 2 when the market already exists, as expected after this sale. `npm run devnet:key` creates a dedicated project identity locally. It never reads the user's default Solana wallet. Do not fund this identity with mainnet assets.

Only after authorization to broadcast to devnet, the maintainer can use `npm run devnet:deploy -- --broadcast-devnet` for an initial [program deployment](https://solana.com/developers/docs/core/programs/program-deployment). The command requires the correct initial program signer, a dedicated operator with enough devnet test SOL and a fresh program ID. It refuses upgrades. Check rents, buffer requirements and fees at execution time. After a partial upload, the guarded tool checks the authority, buffer size and all existing bytes before sending only missing chunks. It refuses incompatible buffer contents.

After deployment, `npm run devnet:proof -- --broadcast-devnet` sends a single fresh two-guest rehearsal to the public test networks. It requires a matching program, a fresh operator market, synchronized clocks and a project reserve of 0.15 test SOL. It checks delegation, the actual sale and the validator-signed commit. It prints Explorer links only after verification. A network or timing failure may leave partial public state. The maintainer tool saves confirmed transaction bytes and complete receipts under the private project directory. If a request fails, inspect the confirmed ledger state before any further broadcast. Never replay a purchase merely because its confirmation was delayed.

Verify a completed proof without a signing key with `npm run devnet:verify -- path/to/devnet-proof.json`. For the included original sale, the check also reads the bundled continuation through the resale and compares the current program and accounts with the latest recorded state. Later changes to those accounts or a devnet reset can invalidate the comparison. Keep keys and private logs out of the evidence package. A local receipt, read-only oracle subscription or program deployment alone does not satisfy a request for a public delegation transaction.
