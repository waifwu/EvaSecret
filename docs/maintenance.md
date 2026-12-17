# Developer guide

[Back to the README](../README.md) · [Assets](#assets) · [Translations](#translations) · [Tests](#tests) · [Cloudflare Pages](#cloudflare-pages)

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
| Main menu and phone layout | [index.html](../web/index.html), [front.css](../web/front.css), [front.js](../web/js/front.js), [phone.js](../web/js/phone.js) |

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
