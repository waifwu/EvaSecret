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
| Flowchart, read text and scene replays | [flow.js](../web/js/flow.js), [memory.js](../web/js/memory.js) |
| Cut Content | [cut.js](../web/js/cut.js), [cut-words.js](../web/js/cut-words.js) |
| Audio playback and ADX decoding | [sound.js](../web/js/sound.js), [adx.js](../web/js/adx.js) |
| Main menu, phone layout and touch gestures | [index.html](../web/index.html), [front.css](../web/front.css), [front.js](../web/js/front.js), [phone.js](../web/js/phone.js) |

The pause menu stops the story clock, voices, effects and video while the music continues. The load screen includes an autosave and a chapter checkpoint. Saves also record progress in the scenario chart and picture album.

### Flowchart and read text

At startup [flow.js](../web/js/flow.js) reads the whole script once, in about 15 ms. It lists the 10,984 places a player can read: lines, words set inside a line (command `0x100a`) and movies (`0x16a0`). It builds each chapter from `CHAPTER_DATA`, `CARD_PACK_DATA` and `cardValInfo`, and follows every scene from its label to its return. That walk finds the scene’s story choices and the `$next_chapter` values that link the chapters. It leaves out what only the developers can reach: choices worded as debug ones, and the five blocks guarded by `$flag[849] == 1`, a flag that only `DebugGameMenu2` sets.

[memory.js](../web/js/memory.js) keeps a bit per readable place in `soe.read`, the scenes played in `soe.scenes` and the answers picked in `soe.picks`. A new `SOE.G2` with a different number of readable places starts the read record afresh. Each scene’s starting state, up to about 1 KB of variables plus the music, the windows and their frames, goes to the `scenes` store of the IndexedDB database `soe`, since 623 of them would not fit in `localStorage`.

The flowchart itself is `flowchart()` in [screens.js](../web/js/screens.js). Every hexagon sits in a cell of the `CHT_BG` honeycomb: cell (c, r), with c + r even, is centred at x = 2.5 + 35c, y = 17.5 + 20r, and `CS_HEX` drawn at 0.82 fits inside it. The whole-story view places each chapter by hand in `WHOLE`, with `HUB` naming the empty cell where a chapter’s endings branch, since the story’s shape never changes. A chapter page is laid out from its stages: main scenes down column 2, up to three other scenes along the row in columns 4, 6 and 8, and any more half a row lower in columns 5, 7 and 9. A chapter counts as cleared when the game’s own flag is set or its last main scene has been played. The panel’s words, like those of the question boxes and the save screens, are paragraphs kept for screen readers; `ink()` paints them on a canvas at the game’s 640 × 448, as [story-text.js](../web/js/story-text.js) does for the dialogue, so they scale up with the pictures.

The question before read text is `offerSkip()` in [game.js](../web/js/game.js), drawn by `box('skip')` in [screens.js](../web/js/screens.js). Its third answer and the pause menu’s **Hide Skip Prompt** both set `askSkip` to false in `soe.settings`.

The VM tells `game.js` when the game loop calls a scene (opcode `0x16`). To replay one, `game.js` stops the title script, loads that starting state and runs the scene’s label until it returns. The script draws the windows’ frames (layers 80 and 81) only once, in `Platform_Start`, so a cleared stage keeps them, and a replay puts back the frames the scene started with; a scene played before this player kept starting states gets them from the script’s own `MSG_WINDOW2_ON` and `MSG_WINDOW_ON`. It then restores the variables and restarts the title script, which `chartAt` sends straight through Extra to the flowchart. Saving is off during a replay, and any request for the map, the title or a save screen ends it.

### Cut Content

[cut.js](../web/js/cut.js) draws the lists, in the windows the story’s choices use. [cut-words.js](../web/js/cut-words.js) holds the scenes, the movies, the kinds of pictures and sounds, and every word in the three languages. The names of the unused pictures and sounds come from `web/data/cut.json`, which `cut_content.mjs` makes by looking for each file’s name in the script, the game’s tables, the player and the program from the disc. It stops if the script can reach a scene listed as cut.

A picture group opens in `album()` in [screens.js](../web/js/screens.js), which lays out a picture made of several pieces on as many sheets as it needs. A scene plays through `replayCut()` in [game.js](../web/js/game.js), like a flowchart replay but always from a new game’s state. An entry with `from` starts partway through a scene, at the first command the game can’t reach. When the scene ends, `cutBack` sends the title script straight back to the list.

### Startup

[The page head](../web/index.html) uses `modulepreload` so the browser can fetch the dependencies of `game.js` together. Run `node web/test/preload.mjs` after changing imports.

Preloading the game data and Japanese font would add about 3.5 MB of early requests alongside 400 KB of menu images. The menu images are now about 900 KB at 2x, so the measurements below predate them. In local tests, requesting those files at normal priority saved 0.2 seconds on data loading but delayed the logo by 0.5 seconds. The page currently preloads the scripts and lets the player request the data.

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
| `cut_content.mjs` | List the pictures and sounds nothing uses, for Cut Content |
| `convert_movies.sh` | Convert to MP4 the movies the script plays and those of Cut Content |
| `make_font.py` | Recover the original character set in `web/assets/letters.ttf` |
| `upscale.py` | Upscale every PNG master to twice its size with waifu2x |
| `pack_images.py` | Convert the upscaled PNG masters to WebP and verify the results |

### Pictures

Keep original PNGs in `data_bin/images/` and redrawn versions in `data_bin/redrawn/`. The site has only pictures at twice the game's size, in `web/assets/2x/`, laid out as `data_bin/redrawn/` is: `images/` for the game's own, `images/en/`, `images/es/` and `images/ja/` for redrawn lettering, and the main page's logos beside them. The image tables keep their original PNG names. The player requests the matching WebP files at runtime. The English place names in `web/data/places.json` are maintained by hand.

`upscale.py` makes 2x masters in `data_bin/2x/` from both sets, with [waifu2x-ncnn-vulkan](https://github.com/nihui/waifu2x-ncnn-vulkan) (the cunet model, noise level 0). It keeps the release in `data_bin/upscalers/waifu2x/`. It upscales the colour and the transparency apart, keeps fully clear and fully solid areas exactly so, and checks each result against its master. It reports any result that matches its master less closely than 30 dB. The only one is `TST`, a test pattern of one-pixel lines that the script never shows. With `cwebp`, `dwebp` and FFmpeg installed, `pack_images.py` then makes the WebP files. Both tools only remake what is missing or older than its master, so after redrawing art, run both:

```sh
uv run --with pillow --with numpy --with scipy python3 web/tools/upscale.py data_bin
python3 web/tools/pack_images.py data_bin web
```

`pack_images.py` keeps the pictures at WebP quality 90 with exact transparency: 82 MB for all 2,919. Each must match its master to within 36 dB. About one in twelve does not, mostly small interface pieces in strong colours, and those are packed lossless. `node web/test/names.mjs` checks that every picture is there. The comparison of upscalers that led to waifu2x is in `data_bin/upscale-compare/`.

The player paints at twice the game's resolution: 1280 × 896 pixels for the 640 × 448 screen. Positions and sizes stay in game pixels, so each frame is drawn at the `w` and `h` that `images.json` gives it, never at its picture's own size. The canvases, the story text and the menus' words all paint at `SCALE` from [art.js](../web/js/art.js).

### Fonts

The player lays out selectable text at 640 × 448 and paints it at twice that, using [Inter Medium](../web/fonts/Inter-OFL.txt) and [Noto Sans JP Medium](../web/fonts/NotoSansJP-OFL.txt). After changing Japanese menu text, including that of `cut-words.js`, rebuild the font subset with fontTools and the Noto Sans JP variable font.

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

- `english_art.py` draws menus, signs, cards and tutorial images. Use the `pause` or `front` argument to rebuild just the pause menu or main menu. The `flow` argument draws the flowchart’s Extra button and title, `FLOW_00` to `FLOW_02`, in each language’s folder. The game has no such pictures, so `images.json` doesn’t list them and [screens.js](../web/js/screens.js) loads them by name. The `cut` argument does the same for Cut Content’s button and title, `CUT_00` to `CUT_02`, and the `ask` argument for `ASK_00` and `ASK_01`, the third answer to the question before read text.
- `english_scenes.py` redraws lettering within scenes. `english_credits.py` handles the ending credits.
- For the opening movie, run `english_logo.py` to generate frames in `web/assets/movie/en/logo_op/`, then run `english_movies.py` with `EVA_OP` to composite them.

```sh
python3 web/tools/english_art.py data_bin web pause
python3 web/tools/english_art.py data_bin web front
python3 web/tools/english_art.py data_bin web flow
python3 web/tools/english_art.py data_bin web cut
python3 web/tools/english_art.py data_bin web ask
python3 web/tools/english_art.py data_bin web --es
python3 web/tools/english_art.py data_bin web --ja
```

These tools write PNG masters to `data_bin/redrawn/`; run `upscale.py` and `pack_images.py` afterwards, as under [Pictures](#pictures). Translated assets retain the original filenames under language folders in `web/assets/2x/images/` and `web/assets/movie/`. Spanish uses English artwork where a Spanish version is unavailable. Both translations fall back to the original assets.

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
- **Upload limits.** The site has about 10,000 files, of the 20,000 Pages allows. The largest movie is 23.1 MiB, close to the [25 MiB file limit](https://developers.cloudflare.com/pages/platform/limits/).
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
