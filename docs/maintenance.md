# Developer guide

[Back to the README](../README.md) · [Assets](#assets) · [Translations](#translations) · [Tests](#tests) · [Cloudflare Pages](#cloudflare-pages) · [Apps](#apps)

Run commands from the repository root. The player is a static site with no build step. Preparing the game data and translations requires additional local files.

## How the player works

The browser runs the original compiled script, `web/data/SOE.G2`. The menus, map, gauges, save screens and album reproduce the game’s interface. The browser handles storage in place of the PS2 memory card.

| Area | Files under [web/](../web/) |
| --- | --- |
| Script execution and game state | [vm.js](../web/js/vm.js), [game.js](../web/js/game.js), [clock.js](../web/js/clock.js) |
| Scene rendering and animation | [stage.js](../web/js/stage.js), [art.js](../web/js/art.js) |
| Dialogue, choices and history | [messages.js](../web/js/messages.js), [story-text.js](../web/js/story-text.js) |
| Map, gauges, chapter results and menus | [console.js](../web/js/console.js), [screens.js](../web/js/screens.js) |
| Audio playback and ADX decoding | [sound.js](../web/js/sound.js), [adx.js](../web/js/adx.js) |
| Main menu, phone layout and touch gestures | [index.html](../web/index.html), [front.css](../web/front.css), [front.js](../web/js/front.js), [phone.js](../web/js/phone.js) |

The pause menu stops the story clock, voices, effects and video while the music continues. The load screen includes an autosave and a chapter checkpoint. Saves also record progress in the scenario chart and picture album.

### Startup

[The page head](../web/index.html) uses `modulepreload` so the browser can fetch the dependencies of `game.js` together. Run `node web/test/preload.mjs` after changing imports.

Preloading the game data and Japanese font would add about 3.5 MB of early requests alongside 400 KB of menu images. In local tests, requesting those files at normal priority saved 0.2 seconds on data loading but delayed the logo by 0.5 seconds. The page currently preloads the scripts and lets the player request the data.

| Preload strategy | Logo visible | Menu images loaded | Game data loaded |
| --- | ---: | ---: | ---: |
| No module preloads | 0.6 s | 1.0 s | 2.1 s |
| Scripts only | 0.8 s | 1.7 s | 1.8 s |
| Scripts and low-priority data | 0.9 s | 1.7 s | 1.8 s |
| Scripts and normal-priority data | 1.3 s | 1.8 s | 1.6 s |

These measurements used HTTP/1.1, an empty cache, 150 ms of latency per request and 4 MB/s bandwidth. Each configuration ran at least twice.

### Loading ahead

[lookahead.js](../web/js/lookahead.js) runs up to 600 commands and lines ahead on a copy of the game state, exploring each available choice. [prefetch.js](../web/js/prefetch.js) loads up to 12 images, four voice clips, three effects and two music tracks, two requests at a time. It skips voices during fast-forward and leaves movies to the browser’s video player.

In four simulated routes the player anticipated 764 of 768 pictures, 1,248 of 1,249 voice clips, all 35 sound effects and 45 of 46 music tracks. About 30% of prefetched pictures went unused, mostly on alternate routes. In a throttled browser test from **Play** through the first 70 seconds of the prologue, prefetching cut cumulative waits from 8.6 seconds to 0.3 seconds.

## Assets

Keep the disc, extracted files, translation sources and generated assets outside Git. The [tools](../web/tools/) expect prepared inputs in `data_bin/` and `disc/`. The public repository alone cannot reproduce the full game.

| Tool | Purpose |
| --- | --- |
| `build_data.py` | Build the game tables from extracted data |
| `program_tables.py` | Read map and chart data from `disc/SLPM_665.69` |
| `convert_movies.sh` | Convert movies to MP4 |
| `make_font.py` | Recover the original character set in `web/assets/letters.ttf` |
| `pack_images.py` | Convert PNG masters to lossless WebP and verify the results |

Keep original PNGs in `data_bin/images/` and redrawn versions in `data_bin/redrawn/`. With `cwebp`, `dwebp` and FFmpeg installed, repack changed images with the following command.

```sh
python3 web/tools/pack_images.py data_bin web
```

The image tables keep their original PNG names. The player requests the matching WebP files at runtime. The English place names in `web/data/places.json` are maintained by hand.

### Fonts

The player draws selectable text at 640 × 448 using [Inter Medium](../web/fonts/Inter-OFL.txt) and [Noto Sans JP Medium](../web/fonts/NotoSansJP-OFL.txt). After changing Japanese menu text, rebuild the font subset with fontTools and the Noto Sans JP variable font.

```sh
python3 web/tools/japanese_font.py data_bin/fonts/NotoSansJP-VariableFont_wght.ttf
```

## Translations

Translations use offsets into the original script. The source files, style guides and build scripts in `data_bin/translation/` are local to the maintainer’s workspace.

| Language | Chapter files | Style guide | Output |
| --- | --- | --- | --- |
| English | `en/NN.tsv` | `guide.md` | `web/data/en.json` |
| Spanish | `es/NN.tsv` | `guide_es.md` | `web/data/es.json` |

Edit the chapter file, then run the corresponding builder. After changing artwork, pack the images **before** rebuilding the translation so the builder includes the new filenames.

```sh
python3 data_bin/translation/build_en.py
python3 data_bin/translation/build_es.py
```

The builders check coverage, spelling conventions and dialogue length. Run `python3 data_bin/translation/side_es.py` to compare the three languages side by side. For main menu text, edit all three language blocks in [index.html](../web/index.html).

### Translated artwork

The lettering tools use macOS fonts, Pillow, NumPy and SciPy. Movie processing also requires FFmpeg. Source text lives in `data_bin/translation/art*.json`.

- `english_art.py` draws menus, signs, cards and tutorial images. Use the `pause` or `front` argument to rebuild just the pause menu or main menu.
- `english_scenes.py` redraws lettering within scenes. `english_credits.py` handles the ending credits.
- For the opening movie, run `english_logo.py` to generate frames in `web/assets/movie/en/logo_op/`, then run `english_movies.py` with `EVA_OP` to composite them.

```sh
python3 web/tools/english_art.py data_bin web pause
python3 web/tools/english_art.py data_bin web front
python3 web/tools/english_art.py data_bin web --es
python3 web/tools/english_art.py data_bin web --ja
```

Translated assets retain the original filenames under language folders in `web/assets/images/` and `web/assets/movie/`. Spanish uses English artwork where a Spanish version is unavailable. Both translations fall back to the original assets.

## Tests

| Command or file | What it checks |
| --- | --- |
| `node web/test/preload.mjs` | Module imports and preload paths |
| `node web/test/names.mjs` | Asset paths and capitalization, including both translations |
| `node web/test/headless.mjs` | Script execution with scripted choices |
| `node web/test/lookahead.mjs 80 3` | Prefetch coverage along a route. Change the second number to vary the route. |
| `node web/test/adx.mjs path/to/clip.adx` | Audio decoding against FFmpeg |
| [soak.js](../web/test/soak.js) | Automated play with random choices. Run in the browser console after starting the game. |

## Cloudflare Pages

[wrangler.toml](../wrangler.toml) points to `web/` and the Pages project `evasecret`. Deploy from a complete local workspace. A Git checkout lacks the game data and media. **Deploying makes the files under `web/` publicly accessible**, including the game files, translations, tests and tools.

Run the checks first. The production branch is `main`. Other branches create previews.

```sh
node web/test/preload.mjs && node web/test/names.mjs
```

After both checks pass, deploy with Wrangler.

```sh
npx wrangler pages deploy web --project-name evasecret
```

- **Video seeking.** Use [secret.ayanami.date](https://secret.ayanami.date/) for playback. The custom domain returned partial responses to MP4 byte-range requests in testing. The default Pages address returned whole files.
- **Missing files.** Keep [404.html](../web/404.html) so missing assets return HTTP 404 instead of the home page.
- **Upload limits.** The site has about 10,000 files. The largest movie is 23.1 MiB, close to the [25 MiB file limit](https://developers.cloudflare.com/pages/platform/limits/).
- **Caching.** [\_headers](../web/_headers) caches original images, audio and movies for 30 days and translated artwork and movies for one day. Menu buttons, scripts, data and fonts revalidate on each visit. Keep the zone’s Browser Cache TTL set to **Respect Existing Headers**.

## Apps

[desktop/](../desktop/) packs the site into a Windows installer and a Mac app with Electron. [android/](../android/) packs it into an Android app. Each app holds every file under `web/` except the tests, the tools, `serve.mjs`, `_headers` and `404.html`, so build from a complete local workspace. The apps add `SecretOfEvangelionApp/<version>` to the user agent. The page then skips the main menu and starts the game with sound.

- **Saves.** The desktop apps serve the page at `soe://app/` and the Android app at `https://appassets.androidplatform.net/`. Saves are stored per address, so never change either.
- **Version.** `version` in [desktop/package.json](../desktop/package.json) sets it for all three apps.
- **Android Back.** The app sends the page an `appback` event, which works like Esc. Before the game starts, Back leaves the app.

```sh
cd desktop && npm ci
npm run build:win     # desktop/release/SecretOfEvangelion-Setup.exe, its .blockmap and latest.yml
npm run build:mac     # desktop/release/SecretOfEvangelion.dmg
cd ../android && ./gradlew assembleRelease   # android/app/build/outputs/apk/release/SecretOfEvangelion.apk
```

`npm run icon` cuts the icons from `FC03.webp`. Both Mac and Windows builds run it first. Run it yourself before the first Android build.

**Releasing.** Raise the version, build all three, then create a GitHub release tagged `v<version>` with these five files: `SecretOfEvangelion-Setup.exe`, `SecretOfEvangelion-Setup.exe.blockmap`, `latest.yml`, `SecretOfEvangelion.dmg` and `SecretOfEvangelion.apk`. The Downloads page links to these names under `releases/latest/download/`, so the names stay the same in every release.

**Updates.** Each app asks GitHub for the newest release.

- Windows downloads it in the background and installs it when the game closes (electron-updater, `latest.yml`). It checks 5 seconds after starting and every 6 hours.
- The Mac app is not signed by Apple, so it cannot replace itself. It shows a notice, and **Help** downloads the new disk image.
- Android checks at most once a day and offers the download. The player installs it.

**Signing.** The Android app has a key of its own, not the other two games' keys. It is `android/release.keystore`, named with its password in `android/keystore.properties`. Git ignores both, so keep a backup of each: without them, installed apps can never be updated. Check a build with `apksigner verify --print-certs`: the certificate's SHA-256 digest is `d876409445b29bde79c579e8c0f46724d7dc5ea0296bee31efd36407f26b3c56`. Without the key the release build is unsigned and will not install. A debug build (`./gradlew assembleDebug`) installs, but a release cannot be installed over it until the debug app is removed, which deletes its saves.

**Trying a desktop app from its folder.** `npm start` in `desktop/` serves `web/` directly. `SOE_UPDATE_FEED=<url>` points the update check at a test feed. `SOE_DRIVE=<script>` runs a script that drives the window, and `SOE_UNSEEN=1` keeps the window off the screen. Add `--user-data-dir=<folder>` to keep test saves out of the installed app's.
