# Secret of Evangelion

**[Play in your browser](https://secret.ayanami.date/)** · [Controls](#controls) · [Apps](#apps) · [Run locally](#run-locally) · [Developer guide](docs/maintenance.md)

An unofficial browser version of the 2006 PlayStation 2 visual novel. It runs the original game script with the Japanese voices, artwork, music and movies. The browser player adds a pause menu, auto mode, full screen and autosaves.

## Languages

Use the language button on the main menu or switch from the pause menu mid-scene. The player uses your browser’s preferred language until you make a selection. All three languages share the same saves.

| Language | Translation coverage |
| --- | --- |
| English | Dialogue, choices, menus, signs, scene artwork and movies |
| Spanish (Latin America) | Dialogue, choices, menus and map labels. Other artwork and movies use English lettering. |
| Japanese | Original dialogue and artwork |

## Controls

| Action | Keyboard, mouse or touch |
| --- | --- |
| Finish or advance a line | Click, tap, Enter or Space |
| Pause | Press P or swipe down. During dialogue, you can also press Esc or tap the top-right corner. |
| Navigate menus and the map | Use the arrow keys and Enter, or select an option with a click or tap. On a touch screen, drag the map’s list of places or the row of saves to move it. |
| Go back from a menu screen, the pause menu or the text log | Esc, or touch and hold for half a second |
| Open the map’s system menu | Esc or **System Menu** |
| Read earlier dialogue | Page Up, ↑, scroll up, swipe up or **Text Log** |
| Hide dialogue | H or **Hide Text**. Click or tap to restore it. |
| Fast-forward | Hold Ctrl, touch and hold the story with one finger or two, or choose **Fast Forward**. It stops when you let go. |
| Turn album pages | Page Up or Page Down, or swipe sideways |

On a phone, turn the screen sideways to play. Swipe toward the bottom of the game screen to pause. If the phone leaves full screen, your next tap returns to it, unless you chose **Window** in the pause menu. The pause menu also lets you skip scenes, turn on auto mode or replay the opening movie.

## Saves

Choose **Save** from the pause menu during dialogue, except in the prologue. The game also saves automatically on the map and keeps a separate checkpoint at the start of each chapter.

Saves are specific to your browser and site address. The live site and a local copy use separate saves. **Clearing site data deletes your progress.**

## Apps

The Windows, Mac and Android apps hold the whole game and play offline. Download them from the **Downloads** page of the main menu or from the [latest release](https://github.com/waifwu/EvaSecret/releases/latest). They start the game at once and say when a new version is out. The Windows app installs updates by itself. Saves made in the browser do not carry over to an app. On Android, the Back button works like Esc.

## Run locally

This repository contains the browser player and its tools. A fresh clone needs two additional folders prepared from your own game files.

| Folder | Contents |
| --- | --- |
| `web/assets/` | Images, audio and movies |
| `web/data/` | Game script, lookup tables and optional translations |

Both folders are [excluded from Git](.gitignore). With the files in place and Node.js installed, run this command from the repository root.

```sh
node web/serve.mjs
```

Open [localhost:8137](http://localhost:8137) in Chrome or another Chromium browser. Press Ctrl+C in the terminal to stop the server.

See the [developer guide](docs/maintenance.md) for the player architecture, asset preparation, translation workflow, tests and Cloudflare Pages deployment.
