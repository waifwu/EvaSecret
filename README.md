# Secret of Evangelion

**[Play in your browser](https://secret.ayanami.date/)** · [Controls](#controls) · [Apps](#apps) · [Run locally](#run-locally) · [Developer guide](docs/maintenance.md)

An unofficial browser version of the 2006 PlayStation 2 visual novel. It runs the original game script with the Japanese voices, artwork, music and movies. The browser player adds a pause menu, auto mode, full screen, autosaves, a flowchart of every scene, an offer to skip dialogue you have already read and a collection of the content cut from the game.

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
| Turn album or Cut Content pages, or flowchart chapters | Page Up or Page Down, or swipe sideways |

On a phone, turn the screen sideways to play. Swipe toward the bottom of the game screen to pause. If the phone leaves full screen, your next tap returns to it, unless you chose **Window** in the pause menu. The pause menu also lets you skip scenes, turn on auto mode or replay the opening movie.

## Flowchart and read text

Choose **Extra**, then **Flowchart**, to see the whole story. Each chapter is a hexagon in the honeycomb of the background, and the three routes run from top to bottom side by side, branching where the story does. Chapters you have started turn green, with a gold rim once cleared. Up and down follow the story; left and right move to the next route. Select a chapter to open its page.

A chapter’s page also runs from top to bottom, one row for each stage of the map. The main story runs down the left column, and the other scenes on offer at that stage sit beside it: side stories first, then scenes that don’t advance the story. Scenes you have played show the colors of the story map. Select one to read it again. A small diamond marks a scene with a choice; select the scene to see the answers, with the ones you picked highlighted. The chapter it comes from stands at the top and the chapters it leads to at the bottom; select one to go there. **Cancel** or Esc goes back to the whole story. To leave a scene you are reading again, choose **Back to Flowchart** from the pause menu.

When dialogue you have already read comes up, the game asks whether to skip ahead. **Yes** fast-forwards to the next unread line, choice or menu. **No** keeps reading and won’t ask again until new dialogue or the next scene. **Don’t Show Again** keeps reading and turns the question off for good. You can also turn it off with **Hide Skip Prompt** in the pause menu, and back on with **Show Skip Prompt**.

The player keeps track of what you read and play from this version on. Scenes you finished earlier count as played if your system data recorded them, but they replay from a new game’s state, so details that depend on earlier choices may differ.

## Cut content

Choose **Extra**, then **Cut Content**, for what is on the disc but never appears in the game. It gives away parts of the story.

- **Scenes**: 19 scenes, or ends of scenes, that no route reaches. Select one to play it. To leave early, choose **Back to Cut Content** from the pause menu.
- **Pictures**: 338 unused pictures, sorted by kind. When a picture has more pieces than fit on the screen, click or press → for the rest.
- **Movies**: 32 movies the game never plays.
- **Sounds**: unused music, sound effects and voice clips. Select one to hear it, and again to stop it.
- **Notes**: other traces the developers left.

## Saves

Choose **Save** from the pause menu during dialogue, except in the prologue. The game also saves automatically on the map and keeps a separate checkpoint at the start of each chapter.

Saves are specific to your browser and site address, as is the record of what you have read and played. The live site and a local copy use separate saves. **Clearing site data deletes your progress.**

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
