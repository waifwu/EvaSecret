# Secret of Evangelion in the browser

A web player that runs the game's own script with its original pictures, voices, music and videos.

## Play

```bash
node web/serve.mjs
```

Then open <http://localhost:8137> in Chrome or another Chromium browser; Safari and Firefox are untested. The server only answers this computer.

The page opens on a main page with four buttons: PLAY, ABOUT, DOWNLOADS and OTHER GAMES. Arrow keys and Enter or the mouse choose one; Escape, BACK or the browser's own Back button returns. `#about`, `#downloads` and `#games` at the end of the address open a page directly. Reload the page to come back here from the game.

The `assets` and `data` folders hold copyrighted game files taken from your own disc. Keep them to yourself: don't upload this folder or put it on a public site.

## Language

The story can be read in English, Spanish or the original Japanese. Voices stay Japanese.

- **English** covers every line and choice, and the lettering inside the pictures and videos, redrawn in the game's own style: menus, options, place signs, chapter cards, the cards between scenes and the tutorial.
- **Spanish** is text only: every line and choice, the chapter names in the saves and the question boxes, in neutral Latin American Spanish. Pictures and videos show the English lettering.

The pause menu has a plate for the next language: SPANISH TEXT, then JAPANESE TEXT, then ENGLISH TEXT again. The line on screen, the text log, choices and pictures change at once, and videos the next time one plays. A line from a save made before this worked changes with the next one. Saves work in every language.

## Controls

| Action | How |
| --- | --- |
| Next line, finish the current line | Click, tap, Enter or Space |
| Pause menu | Escape or P. On the map, and in screens that Escape closes, use P. A PAUSE plate shows in the top right corner for 3 seconds when the story's text starts; while there is text, a click or tap on that place works after that too |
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
- **Lettering** in dialogue, choices, history, question boxes, saves and the main page uses [Inter Medium](fonts/Inter-OFL.txt) for Latin text and [Noto Sans JP Medium](fonts/NotoSansJP-OFL.txt) for Japanese. Both are bundled in `fonts/` for offline play. The player draws the letters at 640 × 448 and scales them with the scene. Dialogue and history remain selectable. The Japanese subset covers the characters in `assets/letters.ttf`, the game's original typeface, which the player no longer uses.
- **New, not from the game:** the main page, laid out like the game's NEW GAME menu, with its background, ruler and question box; the pause menu, drawn and laid out like the game's SYSTEM MENU, with auto, full screen and the two plates in the corner; the autosave and start-of-chapter slots 20 and 21 in the load row; and the English and Spanish translations, with redrawn English lettering. Their letters are a little smaller than the Japanese ones and stand on four lines instead of three, and they appear twice as fast, because both languages need more of them.
- **Left out on purpose:** the memory card checks and their messages, which have no meaning in a browser.
- **Slightly different:** the history also works in the tutorial and prologue, where the original switches it off.
- **On the disc but never used by the finished game, so not here either:** 32 videos, the place information pictures, an older save screen, an older chart, and the developers' test menu.

## Loading ahead

What the story will show and play next loads while you read ([js/lookahead.js](js/lookahead.js), [js/prefetch.js](js/prefetch.js)).

- **Looking ahead.** The game's own script runs on from where the story stands, on a copy of its variables, and notes the pictures, voices, effects and music its commands name, and the pictures of the menus and map screens it opens, without showing or playing anything. It goes 600 commands and lines ahead. Where you decide (a story choice, a place on the map, New game or Continue on the title, the mode menu, a question) it follows every answer.
- **Loading.** The nearest 12 pictures, 4 voices, 3 effects and 2 pieces of music load two at a time through the player's own loaders, so the scene finds them decoded in the caches it reads. Music already playing is left out, and so are voices during fast-forward, which plays none. Videos are not loaded ahead: the video element streams them.
- **Keeping ahead.** It looks again each time the game waits for you and as soon as you have answered. Where the story plays by itself, it looks again once the script has given half as many commands as the last look got through. Each picture shown and sound played moves the window on.
- **Cost.** A look ahead runs for about half a millisecond at the median. It pauses every 4 ms so the picture keeps moving; the longest stretch without a pause was 7 ms, in the loops that set up a new game.

Measured:

- `node web/test/lookahead.mjs 80 3` plays the script without a browser, answering as a player would; the second number changes which places it picks. Along four routes of 14 to 41 places on the map, 764 of 768 pictures, 1248 of 1249 voices, all 35 effects and 45 of 46 pieces of music had been loaded, with a wait of the game's in between, before the scene first asked for them. About three in ten pictures loaded were never shown: mostly the first ones of places and choices not taken.
- In the browser, through a line slowed to 150 ms a request and 4 MB/s, from PLAY through the title, the mode menu and 70 seconds of the prologue: without loading ahead, none of the 27 pictures, 12 voices and 2 pieces of music were ready when first asked for, and the scene waited 8.6 seconds in all. With it, all were ready but the 3 pictures shown the moment PLAY is pressed, and the scene waited 0.3 seconds.

## Files

- `js/vm.js` runs the compiled script `data/SOE.G2`; `js/game.js` answers its commands. `js/lookahead.js` runs the script ahead on a copy and `js/prefetch.js` loads what it finds (see Loading ahead).
- `js/stage.js` and `js/art.js` draw the picture, `js/messages.js` and `js/story-text.js` the text, `js/console.js` the map, gauges, result and chart, `js/screens.js` the menus, `js/sound.js` and `js/adx.js` the sound. `js/clock.js` is the story's time, which the pause menu stops.
- `index.html` holds the words and links of the main page, `front.css` its looks and `js/front.js` its keys and pages. To offer a download or add a game, edit the sections `downloads` and `games` there.
- `tools/build_data.py`, `tools/convert_movies.sh` and `tools/make_font.py` made the tables, `assets/movie` and `assets/letters.ttf` from `data_bin`. `tools/program_tables.py` read `data/map.json` and `data/chart.json` from the game program, `disc/SLPM_665.69`. `data/places.json`, the English place names, was written by hand.
- `data/en.json` is the translation, stored by each text's place in the script, so the script itself is unchanged. Without this file the player runs in Japanese. To change a line, edit `data_bin/translation/en/NN.tsv` (one file per chapter) and run `python3 data_bin/translation/build_en.py`, which first checks that no text is missing, that each one fits its window, and that common names are spelled one way. Names, terms and style are in `data_bin/translation/guide.md`.
- `data/es.json` is the Spanish translation, made the same way from `data_bin/translation/es/NN.tsv` by `python3 data_bin/translation/build_es.py`. Its own rules, such as who says tú and who says usted, are in `guide_es.md` there. `side_es.py` writes `side_es/NN.txt`, with Japanese, English and Spanish under each other. Without this file the pause menu leaves Spanish out.
- `assets/images/en` and `assets/movie/en` hold the pictures and videos with English lettering, under the same names as the originals, which stay untouched. `tools/english_art.py` draws the menus, signs, cards and tutorial, and the plates of the pause menu (`assets/images/PAUSE_*.png`; `python3 web/tools/english_art.py data_bin web pause` draws only those; `front` does the same for the buttons and titles of the main page, `assets/images/FRONT_*.png`), `tools/english_scenes.py` the writing inside story pictures, `tools/english_logo.py` the logo, `tools/english_movies.py` the cards in the videos and `tools/english_credits.py` the ending credits. Their words are in `data_bin/translation/art*.json`. They need macOS for its fonts, Python with Pillow, numpy and scipy, and ffmpeg for the videos. The logo in the opening takes two steps: `english_logo.py` writes its frames to `assets/movie/en/logo_op`, then `english_movies.py` with `EVA_OP` lays them into the video; the folder can go afterwards. Run `build_en.py` after them: it lists the files in `data/en.json`, and the player shows the original for anything not listed.
- `test/headless.mjs` plays the script without a browser; `test/lookahead.mjs` plays it with the look ahead and reports how much was loaded before the scene asked for it; `test/adx.mjs` compares the sound decoder with ffmpeg; `test/soak.js` plays the whole game by itself in the browser.
