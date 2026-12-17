# Secret of Evangelion in the browser

[Play Secret of Evangelion](https://secret.ayanami.date/) in English, Spanish or Japanese.

This browser player runs the game's own script with its original pictures, voices, music and videos.

## Play locally

The repository contains the player and tools. To play locally, you also need the game files in `web/assets/` and `web/data/`. Once you have them, run this command from the repository root with Node.js installed.

```bash
node web/serve.mjs
```

Then open <http://localhost:8137> in Chrome or another Chromium browser; Safari and Firefox are untested. The server only answers this computer.

The page opens on a main page with four buttons: PLAY, ABOUT, DOWNLOADS and OTHER GAMES. Arrow keys and Enter or the mouse choose one; Escape, BACK or the browser's own Back button returns. The smaller button below them shows the language, and pressing it goes on to the next one: the main page and the story change together. It is the same setting as in the pause menu. Until one is chosen, the main page opens in the first of the browser's languages that it has, else in English; the browser's follow the device's, so a phone set to Japanese or Spanish opens in it. Pressing PLAY starts the story in the language shown without choosing it, so a later visit still follows the device. `#about`, `#downloads` and `#games` at the end of the address open a page directly. Reload the page to come back here from the game.

On a phone PLAY also goes to full screen and turns the screen to landscape; WINDOW in the pause menu leaves both. A swipe down opens the pause menu; the page no longer reloads when pulled down. An iPhone allows a page neither, so there the game lies on its side while the phone is upright.

The `web/assets/` and `web/data/` folders hold copyrighted game files taken from your own disc. The English and Spanish text also lives in `web/data/`. Keep both folders out of Git as configured in [`.gitignore`](.gitignore). Deploying the site to Cloudflare makes those files public.

## Language

The story can be read in English, Spanish or the original Japanese. Voices stay Japanese.

- **English** covers every line and choice, and the lettering inside the pictures and videos, redrawn in the game's own style: menus, options, place signs, chapter cards, the cards between scenes and the tutorial.
- **Spanish** covers every line and choice, the chapter names in the saves and the question boxes, in neutral Latin American Spanish, and the lettering of the menus, redrawn like the English: mode menu, options, result, system menu, pause menu, the main page and the place names on the map. Place signs, chapter cards, the cards between scenes, the tutorial, story pictures, the logo, videos and credits still show the English lettering.
- **Japanese** is the game's own text and lettering. Its main page shows the game's title logo, cut from the title screen background and all, and buttons lettered like those of the mode menu; the titles of its pages stay in English, as on the game's own screens.
- Words the Japanese game already showed in English, in its own square type, stay as they are in both translations: NEW GAME and the rest of the title menu, YES and NO, CANCEL, DATA SAVE and DATA LOAD, the album's and the chart's buttons, CHAPTER and COUNT on the map, and the small words under the option steps.

The pause menu has a plate for the next language: SPANISH TEXT, then JAPANESE TEXT, then ENGLISH TEXT again. The line on screen, the text log, choices and pictures change at once, and videos the next time one plays. A line from a save made before this worked changes with the next one. Saves work in every language.

## Controls

| Action | How |
| --- | --- |
| Next line, finish the current line | Click, tap, Enter or Space |
| Pause menu | Escape or P. On the map, and in screens that Escape closes, use P. On a touch screen, swipe down anywhere (down as the game stands, also when it lies on its side on an iPhone); this works wherever P does. A PAUSE plate shows in the top right corner for 3 seconds when the story's text starts; while there is text, a click or tap on that place works after that too |
| Menus and the map | Arrow keys and Enter, or the mouse; the wheel turns the list of places and the row of saves |
| System menu on the map | Escape, or click SYSTEM MENU |
| Album pages | Page Up and Page Down, or the buttons in the picture |
| Earlier lines of the scene | Page Up, the up arrow, wheel up, or TEXT LOG in the pause menu; Escape or a click closes it |
| Hide the text to see the picture | H, or HIDE TEXT in the pause menu; the next click brings it back |
| Fast-forward | Hold Ctrl, or FAST FORWARD in the pause menu; a click ends it |
| Auto, skip scene, language, full screen | In the pause menu. While auto or fast-forward is on, a lit plate in the corner says so; pressing it ends that |
| Save | On the map and after a chapter with the game's own screen. SAVE in the pause menu opens the same screen, and works at any line of text too, but not in the prologue, which plays by itself. The map also saves by itself, and the first map of each chapter has its own save |

Saves and settings stay in this browser, under this address. Clearing the browser's site data deletes them. Saves from the first version of this player still load.

The scenario chart and the picture album fill up as you play. They are written with every save, so after an ending the game asks whether to save them, as the original does.

## The pause menu

While it is open the story stands still: text, pictures, voices, sound effects and videos go on from where they were. The music plays on, as it does behind the game's own SYSTEM MENU. Saving, loading and options open the game's own screens. A line still being written is finished first, so that it can be saved. OPENING MOVIE plays the opening and then comes back to the menu; a click, Enter or Escape ends it early. Up and down go through the plates, left and right change between the two ladders.

## What is original and what is rebuilt

- **Runs from the disc's data:** the whole script, pictures, sprite animations, voices, sound effects, music with its loop points, and videos (converted to MP4).
- **Rebuilt from the game program, with its positions, speeds and sounds:** title with its moving sea, mode menu, Extra menu (scenario chart and picture album), story map, list of places, move counter, relationship gauges, chapter result, options, the save and load row, question boxes, choice boxes, the history of earlier lines and hiding the message window. The starting volumes are the game's own.
- **Lettering** in dialogue, choices, history, question boxes, saves and the main page uses [Inter Medium](web/fonts/Inter-OFL.txt) for Latin text and [Noto Sans JP Medium](web/fonts/NotoSansJP-OFL.txt) for Japanese. Both are bundled in `web/fonts/` for offline play. The player draws the letters at 640 × 448 and scales them with the scene. Dialogue and history remain selectable. The Japanese subset covers the characters in `web/assets/letters.ttf`, the game's original typeface, which the player no longer uses, and those of the main page's Japanese. After changing that text, cut it again with fontTools installed: `python3 web/tools/japanese_font.py data_bin/fonts/NotoSansJP-VariableFont_wght.ttf`. That is the variable font from Google Fonts it was cut from; the same font gives the same file.
- **New, not from the game:** the main page, laid out like the game's NEW GAME menu, with its background, ruler and question box; the pause menu, drawn and laid out like the game's SYSTEM MENU, with auto, full screen and the two plates in the corner; the autosave and start-of-chapter slots 20 and 21 in the load row; and the English and Spanish translations, with redrawn English lettering and Spanish lettering in the menus. Their letters are a little smaller than the Japanese ones and stand on four lines instead of three, and they appear twice as fast, because both languages need more of them.
- **Left out on purpose:** the memory card checks and their messages, which have no meaning in a browser.
- **Slightly different:** the history also works in the tutorial and prologue, where the original switches it off.
- **On the disc but never used by the finished game, so not here either:** 32 videos, the place information pictures, an older save screen, an older chart, and the developers' test menu.

## Starting up

The page's head names every script `js/game.js` imports, however deep (`<link rel="modulepreload">`), so the browser asks for all of them at once while it reads the page. Otherwise it finds each one only when a file that imports it has arrived: `game.js`, then the scripts it imports itself, then the one those import, three rounds one after another before the story's data can even be asked for. After adding or removing an import, run `node web/test/preload.mjs`: it checks the list against the imports, and that every address the head names is a file under exactly that name.

The data files and the Japanese font the game loads before PLAY works are not named there. They come to 3.5 MB, against 400 KB for the main page's pictures. Named too, at low priority they arrived no sooner than with the scripts alone, and at normal priority 0.2 s sooner but with the logo shown 0.5 s later. Measured in the browser through a line slowed to 150 ms a request and 4 MB/s, over HTTP/1.1, nothing cached, at least two loads of each; "data in" is when the last byte of what PLAY waits for arrived, and "pictures in" covers the 7 pictures on the main page's screen:

| | logo shown | pictures in | data in |
|---|---|---|---|
| Before | 0.6 s | 1.0 s | 2.1 s |
| Scripts named (as now) | 0.8 s | 1.7 s | 1.8 s |
| Scripts and data named, data at low priority | 0.9 s | 1.7 s | 1.8 s |
| Scripts and data named, data at normal priority | 1.3 s | 1.8 s | 1.6 s |

The pictures come in later because the data now starts sooner and shares the line with them; before, the rounds of scripts held the data back until the pictures were in. Over HTTP/1.1 the browser also keeps to six connections to a server, so the scripts take three of the 150 ms waits there, where Cloudflare's HTTP/2 and HTTP/3 send them in one. Not yet measured on Pages.

## Loading ahead

What the story will show and play next loads while you read ([lookahead.js](web/js/lookahead.js), [prefetch.js](web/js/prefetch.js)).

- **Looking ahead.** The game's own script runs on from where the story stands, on a copy of its variables, and notes the pictures, voices, effects and music its commands name, and the pictures of the menus and map screens it opens, without showing or playing anything. It goes 600 commands and lines ahead. Where you decide (a story choice, a place on the map, New game or Continue on the title, the mode menu, a question) it follows every answer.
- **Loading.** The nearest 12 pictures, 4 voices, 3 effects and 2 pieces of music load two at a time through the player's own loaders, so the scene finds them decoded in the caches it reads. Music already playing is left out, and so are voices during fast-forward, which plays none. Videos are not loaded ahead: the video element streams them.
- **Keeping ahead.** It looks again each time the game waits for you and as soon as you have answered. Where the story plays by itself, it looks again once the script has given half as many commands as the last look got through. Each picture shown and sound played moves the window on.
- **Cost.** A look ahead runs for about half a millisecond at the median. It pauses every 4 ms so the picture keeps moving; the longest stretch without a pause was 7 ms, in the loops that set up a new game.

Measured:

- `node web/test/lookahead.mjs 80 3` plays the script without a browser, answering as a player would; the second number changes which places it picks. Along four routes of 14 to 41 places on the map, 764 of 768 pictures, 1248 of 1249 voices, all 35 effects and 45 of 46 pieces of music had been loaded, with a wait of the game's in between, before the scene first asked for them. About three in ten pictures loaded were never shown: mostly the first ones of places and choices not taken.
- In the browser, through a line slowed to 150 ms a request and 4 MB/s, from PLAY through the title, the mode menu and 70 seconds of the prologue: without loading ahead, none of the 27 pictures, 12 voices and 2 pieces of music were ready when first asked for, and the scene waited 8.6 seconds in all. With it, all were ready but the 3 pictures shown the moment PLAY is pressed, and the scene waited 0.3 seconds.

## Putting it on Cloudflare

Cloudflare Pages serves the files in `web/` directly. [wrangler.toml](wrangler.toml) sets the output folder and the Pages project, `evasecret`. To deploy from the repository root, sign in to Cloudflare when Wrangler prompts you.

```bash
npx wrangler pages deploy web --project-name evasecret
```

Before each deploy, run `node web/test/names.mjs`: it checks, capitals included, that every file the player can ask for is there under exactly the name it asks for. The Mac's disk ignores capitals, so the local server would find a misnamed file that Pages does not.

The first time, it offers to create the project and asks for its production branch: give `main`. The site is then at `https://evasecret.pages.dev`, or under a slightly different name if that one is taken. Use Wrangler rather than the dashboard, whose drag-and-drop upload takes at most 1,000 files; the site has about 10,000.

- **It is public.** Anyone with the address can fetch the game's pictures, voices, music, movies, script and translated text. The tools and tests under `web/` are public too. You can require a sign-in through Cloudflare Access.
- **Movies.** Safari, and so every browser on an iPhone, plays a video only from a server that answers a request for part of the file with just that part. The site's own domain, `secret.ayanami.date`, does: Cloudflare's cache in front of it cuts the file. The `evasecret.pages.dev` address has no such cache and sends the whole file every time, as `ayanami.date`'s own `pages.dev` address does too (checked 2026-12-17), so give players the domain. A Worker's static assets also send the whole file. Sounds are fetched whole either way.
- **Not found.** `404.html` makes Pages answer an address it has no file for with a 404, as `serve.mjs` does. Without it Pages would take the site for a single-page app and send `index.html` instead, which the player would read as the missing file.
- **Branches.** Wrangler reads the branch from git. A deploy from any branch but `main` makes a preview at `<branch>.evasecret.pages.dev` and leaves the site as it was.
- **Limits.** Pages takes up to 20,000 files on the free plan, each at most 25 MiB. The largest here, the ending movie, is 23.1 MiB, so a bigger encode of it would not fit.
- **Caching.** `_headers` tells browsers how long to keep each file before asking again. The disc's own pictures, sound and movies, which never change, are kept a month. The pictures and movies redrawn with a translation's lettering are kept a day. Everything else is checked on each visit: the page, the styles, the code, the data and the fonts, which must change together, and the pause menu's plates and the main page's buttons, whose plates are numbered by their place in the menu. So a picture repacked or a movie re-encoded under its old name reaches players who have been before only after up to a month, and redrawn lettering after up to a day. Checked on the live site, at both addresses, on 2026-12-17.
- **Saves** belong to the address: saves made at localhost do not show up on the Cloudflare site.
- **On a domain of your own** (`secret.ayanami.date` already sends every rule as written), keep the zone's Browser Cache TTL (Caching → Configuration) at Respect Existing Headers. Otherwise Cloudflare's default of 4 hours overrides every shorter time, the `max-age=0` of the page and its code among them, and a new version reaches players who have been before only hours later.

## Files

Paths in this section are relative to [`web/`](web/), unless they start with `web/`, `data_bin/` or `disc/`.

- `js/vm.js` runs the compiled script `data/SOE.G2`; `js/game.js` answers its commands. `js/lookahead.js` runs the script ahead on a copy and `js/prefetch.js` loads what it finds (see Loading ahead).
- `js/stage.js` and `js/art.js` draw the picture, `js/messages.js` and `js/story-text.js` the text, `js/console.js` the map, gauges, result and chart, `js/screens.js` the menus, `js/sound.js` and `js/adx.js` the sound. `js/clock.js` is the story's time, which the pause menu stops.
- `index.html` holds the words and links of the main page, `front.css` its looks and `js/front.js` its keys, pages and languages. Its words are there in English, Spanish and Japanese side by side, each block marked with `lang`, and each of its pictures names its Spanish and Japanese versions in `data-es` and `data-ja`. To offer a download or add a game, edit the sections `downloads` and `games` there, in all three languages. `js/phone.js` turns the game to landscape on phones. `js/icon.js` cuts the page's icon, the tab's and the one a phone puts on its home screen, from Misato's face picture `FC03` once the page runs.
- `assets/images`, `assets/title-en.webp` and `assets/title-ja.webp` hold the pictures as lossless WebP, pixel for pixel the same as their PNG masters and about half the size. The data still names the PNG files; `js/art.js` asks for the WebP instead. The masters stay in `data_bin`: the game's own pictures in `images`, and everything drawn for this player, laid out as in `assets`, in `redrawn`. `python3 web/tools/pack_images.py data_bin web` makes the WebP of any master that is new or changed and checks every one against its master. It needs cwebp and dwebp (`brew install webp`) and ffmpeg.
- `tools/build_data.py`, `tools/convert_movies.sh` and `tools/make_font.py` made the tables, `assets/movie` and `assets/letters.ttf` from `data_bin`. `tools/program_tables.py` read `data/map.json` and `data/chart.json` from the game program, `disc/SLPM_665.69`. `data/places.json`, the English place names, was written by hand.
- `data/en.json` is the translation, stored by each text's place in the script, so the script itself is unchanged. Without this file the player runs in Japanese. To change a line, edit `data_bin/translation/en/NN.tsv` (one file per chapter) and run `python3 data_bin/translation/build_en.py`, which first checks that no text is missing, that each one fits its window, and that common names are spelled one way. Names, terms and style are in `data_bin/translation/guide.md`.
- `data/es.json` is the Spanish translation, made the same way from `data_bin/translation/es/NN.tsv` by `python3 data_bin/translation/build_es.py`. Its own rules, such as who says tú and who says usted, are in `guide_es.md` there. `side_es.py` writes `side_es/NN.txt`, with Japanese, English and Spanish under each other. It also lists the pictures with Spanish lettering, so run it after `pack_images.py` too. Without this file the pause menu leaves Spanish out.
- `assets/images/en` and `assets/movie/en` hold the pictures and videos with English lettering, under the same names as the originals, which stay untouched. The picture tools write PNG masters to `data_bin/redrawn`; run `pack_images.py` after them to bring the player's WebP up to date. `tools/english_art.py` draws the menus, signs, cards and tutorial, and the plates of the pause menu (`PAUSE_*`; `python3 web/tools/english_art.py data_bin web pause` draws only those; `front` does the same for the buttons and titles of the main page, `FRONT_*`), `tools/english_scenes.py` the writing inside story pictures, `tools/english_logo.py` the logo, `tools/english_movies.py` the cards in the videos and `tools/english_credits.py` the ending credits. Their words are in `data_bin/translation/art*.json`. They need macOS for its fonts, Python with Pillow, numpy and scipy, and ffmpeg for the videos. The logo in the opening takes two steps: `english_logo.py` writes its frames to `assets/movie/en/logo_op`, then `english_movies.py` with `EVA_OP` lays them into the video; the folder can go afterwards. Run `build_en.py` after `pack_images.py`: it lists the files in `data/en.json`, and the player shows the original for anything not listed.
- `assets/images/es` holds the menus with Spanish lettering, under the same names. `python3 web/tools/english_art.py data_bin web --es` draws them with the words of `data_bin/translation/art_es.json` into `data_bin/redrawn/images/es`; then run `pack_images.py` and `build_es.py`. The player shows a picture's Spanish version where there is one, else the English one, else the original. Videos follow the same order, from `assets/movie/es`, which is still empty. Its `front` family draws the main page's buttons and titles in Spanish into the same folder.
- `assets/images/ja` holds the main page's buttons in Japanese, under the same names, as the game's own pictures are Japanese already. `python3 web/tools/english_art.py data_bin web --ja` draws them into `data_bin/redrawn/images/ja`, and cuts `title-ja`, the main page's Japanese logo, from the game's title screen; then run `pack_images.py`.
- `test/headless.mjs` plays the script without a browser; `test/lookahead.mjs` plays it with the look ahead and reports how much was loaded before the scene asked for it; `test/preload.mjs` checks that the page's head names every script `js/game.js` imports (see Starting up); `test/names.mjs` checks that every file the player can ask for is there under exactly that name (see Putting it on Cloudflare); `test/adx.mjs` compares the sound decoder with ffmpeg; `test/soak.js` plays the whole game by itself in the browser.
