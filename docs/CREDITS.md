# Art, audio and credits

## Eight sleeves

The eight illustrations are original drawings made for this project. Coordinates, paths, ink palettes, gradients and seeded grain live in [the Python source](../design/source). Each drawing has a title version and a plain version for custom pressings. The player validates downloaded artwork against the built-in WebP files.

Each sleeve has a matching [panoramic setting](../design/source/worlds.py). The shop uses the full-size or compact version according to the screen. The offline player packs all eight compact settings so it can load a friend's record with a different cover. The [two headphone characters](../design/source/duo.py) and the [original score medal](../design/source/award.py) are illustrations from the first edition.

| Sleeve | Source | Motif |
| --- | --- | --- |
| Afterglow | [afterglow](../design/source/afterglow.py) and [rider](../design/source/ferryrider.py) | A sunset commute with headphones |
| Low Orbit | [orbit](../design/source/orbit.py) | An astronaut and a ringed planet |
| High Tide | [tide](../design/source/tide.py) | A surfer inside a breaking wave |
| Stereo Bloom | [bloom](../design/source/bloom.py) | A flower DJ with a pink boom box |
| Hot Lap | [lap](../design/source/lap.py) | A red rally car at sunset |
| Velour | [velour](../design/source/velour.py) | A sleeping cat in headphones |
| Signal Path | [ridge](../design/source/ridge.py) | A radio telescope in an alpine valley |
| Red Shift | [shift](../design/source/shift.py) | A rippled chrome ring in a red studio |

To regenerate the art, use a separate checkout with Python 3.12 and Cairo installed. This overwrites the generated images. Changing the renderer may affect the artwork hashes used by new players. Existing standalone HTML records keep their own artwork.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r design/requirements.txt
for drawing in afterglow orbit tide bloom lap velour ridge shift vinyl contact worlds duo award
do
  .venv/bin/python design/source/"$drawing".py
done
```

## Turntable, keys and tokens

[The studio](../design/source/product.py) sets up lights, materials, the camera and the Cycles renderer. [The deck](../design/source/plinth.py) has separate renders for the plinth, pickup and fader. They share a camera so the browser can place the bearing, spindle, lights, transport and volume slider on the hardware. The record label turns every 1.8 seconds. The needle follows the playback position. The two level indicators sample the left and right audio channels.

[Keycaps](../design/source/keycaps.py) come in two proportions. The falling notes use the same four finishes as the keys under the lanes. A [stamped token](../design/source/tokens.py) supplies the shop mark, a 36-frame flip and the [wallet stack](../design/source/stack.py). The [earned medal and race crown](../design/source/trophies.py) use the same lights and materials. All models and textures for this hardware were made for the game. The browser draws the grooves, labels, hit effects and moving notes.

The WebP files are included. To render new ones, use CPython 3.11, the Blender 4.5.9 Python module and Pillow in an isolated environment with Blender’s standard Linux libraries. These commands put the new images in a separate folder. Verify the projections before replacing the corresponding files in `web/art/`.

```sh
python3.11 -m venv .cycles
.cycles/bin/python -m pip install bpy==4.5.9 pillow==12.1.1
export PRINT_DIR="$PWD/rendered"
for part in deck arm fader
do
  SAMPLES=32 .cycles/bin/python design/source/plinth.py "$part"
done
for part in still silver bezel
do
  SAMPLES=32 .cycles/bin/python design/source/tokens.py "$part"
done
SAMPLES=14 .cycles/bin/python design/source/tokens.py strip
for size in wide square
do
  SAMPLES=24 .cycles/bin/python design/source/keycaps.py "$size"
done
SIDE=450 SAMPLES=29 .cycles/bin/python design/source/stack.py
SIDE=440 SAMPLES=32 .cycles/bin/python design/source/trophies.py rosette
SIDE=272 SAMPLES=28 .cycles/bin/python design/source/trophies.py crown
```

## Typography and marks

The interface and pitch sheets use [Geist](https://github.com/vercel/geist-font) under the [SIL Open Font License](../web/fonts/geist-OFL.txt). Vinyl labels, sleeves and exports also use [Outfit](../web/fonts/outfit-OFL.txt) and [Unbounded](../web/fonts/unbounded-OFL.txt). The player loads all three locally.

The [inline symbols](../web/marks.js) include the gradient mark from [Solana's brand assets](https://solana.com/branding) and the white mark from [MagicBlock](https://www.magicblock.xyz/) and its [logo kit](https://drive.google.com/drive/folders/12xEAVbwc8wNuJcT09ujTiHC7DHacvubS). They identify the software or price source. The gold waveform coin represents local test credits.

## Music

First Press is a set of eight original 64-bar arrangements at 120 BPM. Each record has a 16-second playable cut and a 2:08 arrangement. The market part comes from 32 prices. The band, musical interpretation and mastering are separate from the program receipts. A token represents one numbered pressing. Listeners can copy the audio and play their own parts without moving the token.

| Record | Market | Arrangement | Buyer and helper voices |
| --- | --- | --- | --- |
| Afterglow | SOL | French house, vocal cuts and electric guitar | Grand piano and guitar |
| Low Orbit | BTC | Half-time breaks and string sections | Rhodes and guitar |
| High Tide | ETH | City pop with an alto sax line | Guitar and grand piano |
| Stereo Bloom | SOL | Rhodes and muted guitar over boogie drums | Guitar and grand piano |
| Hot Lap | BTC | Racing engine, strings and disco guitar | Grand piano and guitar |
| Velour | ETH | Jazz trio with piano, bass and brushes | Guitar and Rhodes |
| Signal Path | SOL | Chopped voice and UK garage | Grand piano and guitar |
| Red Shift | BTC | Fuzz guitar over a dark disco bass line | Grand piano and guitar |

The [catalog](../audio/catalog.js) selects the eight studio arrangements using the asset, mix and 32 lanes. Other live and archive cuts use a [new arrangement derived from the selected chart](../audio/press-band.js). All three custom styles feature sampled instruments. The drummer, bass and guitar respond to the order of that record’s prices. A worker builds eight sections on demand, leaving room for each performer.

[The score](../audio/score.js) chooses pitches and places the responses between the market notes. [The instrument bank](../audio/touch.js) varies articulation, stereo placement, attack and velocity. The [session mixer](../audio/studio.js) combines them with the band. The browser overlays the first player at 0:48, the second at 1:20 and both at 1:36 when those parts exist. A muted part stays synchronized and is also omitted from a saved WAV. [MIDI](../audio/midi.js) carries editable notes and an accompaniment guide. The audio export is a 48 kHz stereo WAV.

### Instrument and source credits

[Full credits, source links and licenses](../audio/CREDITS.txt) are included in the shop, listening copies and arcade. Short instrument recordings have been tuned, equalized, cropped, resampled and encoded. The player pitches and shapes them again as notes are played.

- **Piano** uses [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm, SFZ remapping by kinwie, under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- **Electric piano** uses Jeffrey Learman’s [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d), a 1977 Rhodes Mark I Stage 73, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Sax, guitars, bass, drums and strings** draw on CC0 instruments from Karoryfer Samples, Versilian Studios, Virtuosity Drums and VSCO Community Edition. The credits file names the libraries, performers and sample editors.
- **Vocal cuts and funk guitar** use edited and mixed excerpts from MusicRadar’s [SampleRadar vocals](https://www.musicradar.com/news/tech/free-female-vocal-samples) and [funk and soul guitar](https://www.musicradar.com/news/sampleradar-funk-soul-guitar-samples). Afterglow uses both. Signal Path uses the voice. The distributions contain these performances as part of the music. They do not include the original sample packs.
- **Market observations** use archived and live BTC/USD, ETH/USD and SOL/USD readings from the [MagicBlock oracle](https://docs.magicblock.gg/pages/tools/oracle/implementation). The [archive](../assets/recordings.json) and [Daybreak capture](../assets/daybreak.json) are historical examples for a game.

## Demo production

The [gallery](../design/shots/) uses Playwright captures of real screens in the local shop, the offline challenge and the recorded devnet player. [Thumbnail generation](../design/source/previews.py) downsizes the eight selected stills for the demo. Opening a still loads the full 1440 × 900 image. The shop and the two A4 pitch sheets use the same record artwork. [The halftone generator](../design/source/halftone.py) uses Pillow to draw the transparent dot mask shared by the store, stage, record player and press. Each sleeve supplies its own colors.

The interactive demo uses scripted guest profiles and test credits. Its four mix comparisons use the same audio engine as the shop. The devnet sale and separate local rehearsals use the archived Afterglow chart. Daybreak uses the 32 new quotes captured in a local connection test. Run `npm run cover` to render the [cover](../showcase/cover.webp) in Chromium. Run `npm run pitch` for the English and Indonesian handouts. Their [print layout](../showroom/pitch.css) and [bilingual copy](../scripts/pitch.mjs) are included.

## Software

See [the JavaScript lockfile](../package-lock.json), [Rust lockfile](../program/Cargo.lock) and [validator lockfile](../tools/localnet/package-lock.json) for pinned dependencies. The Solana program uses Anchor and the [MagicBlock ER SDK](https://github.com/magicblock-labs/ephemeral-rollups-sdk). The interactive shop runs on MagicSVM by default. Its separate two-validator path uses Surfpool and MagicBlock's Ephemeral Validator.

The game and offline players include notices for Geist, Outfit, Unbounded, the Noble libraries, Solana Kit transaction codecs, the Base58 libraries, QR Code Generator for JavaScript by Kazuhiko Arase (MIT) and jsQR (Apache 2.0). QR encoding and image reading run locally. In the extracted demo these are in **notices.txt**, with separate copies of the Outfit and Unbounded licenses under **fonts/**. Each portable HTML record embeds its own notices.

© Third-party projects retain their respective rights. Their names identify the underlying software and data sources.
