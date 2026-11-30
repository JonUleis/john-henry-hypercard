# john-henry-hypercard

Web recreation of the They Might Be Giants _John Henry_ HyperCard stack, originally authored by John Linnell and [released on alt.music.tmbg](https://groups.google.com/d/msg/alt.music.tmbg/0Io_rCkgQcA/pYldG5Be790J) in May 1994.

Developed October 25-26, 2019 by [Jon Uleis](https://jonuleis.com).

Until 2026, each song played back a recording taken of the original stack with Mini vMac. Now clicking a song plays it, as the stack did: the stack's own `play` commands and `snd` samples go through a recreation of HyperCard's sound playback. Script Editor on the desktop opens any song's HyperTalk script in a window like HyperCard 2.4.1's; press Play and each note lights up as you hear it, while a scope draws the sound. Samples lists every sound in the stack, in a Finder list view, and plays each at its own pitch; Instructions explains the `play` command, and Read Me says which parts are new. The originals read only: Copy or New makes a song of your own, kept in this browser and listed in the editor's song menu, which also imports songs from text files. Share gives any song a link that opens it in the editor, and saves it as a text file.

## Links

**Check it out**
🎸 https://johnhenry.tmbg.app/

**Original HyperCard stack** (thanks [Mike Buffington](http://mikebuffington.net/))
🎵 https://johnhenry.tmbg.app/hc.zip

**2004 Flash port by Bryce Hurst**
🎹 http://tmbg.bryceland.com/JHstack.php

## Technologies used

### Software

- [Mini vMac](https://www.gryphel.com/c/minivmac/) - Macintosh emulator used to record the playback the audio engine was calibrated against
- [ImageOptim](https://imageoptim.com/mac) - lossless PNG compressor
- Adobe Photoshop CC
- Visual Studio Code
- This project is tested with BrowserStack

### In the build

- [Vue CLI](https://cli.vuejs.org/) - Standard tooling for Vue.js development
- Chicago 12, Geneva 9, Times 12 and Monaco 9 - Apple's System 6.0.8 bitmap fonts, rebuilt as webfonts by `tools/build_art.py`
- [ismobilejs](https://npmjs.com/package/ismobilejs) - In-browser device detection library

## How the art works

The card is drawn from code, one CSS pixel per Mac pixel, from the original stack and the System 6.0.8 startup disk (both in `hc.zip`). It matches the original stack running in Mini vMac pixel for pixel. `tools/build_art.py` builds it:

- System 6.0.8's Chicago 12, Geneva 9, Times 12 and Monaco 9 bitmap fonts become webfonts whose outlines trace each pixel, so `font-size: 12px` draws Chicago 12 exactly. Bold is QuickDraw's: each glyph ORed one pixel to the right.
- The title and the About box are painted in faces that the System doesn't have. Their letters are cut from the card painting into two small fonts.
- The John Henry and house icons, the About box figure and the Cool button's rounded frame become SVG paths.
- `src/hypercard/art.json` records where HyperCard places each button's icon and name, and where TextEdit centers each line of the About field.

## How the audio works

`tools/extract_stack.py` reads the original disk image in `hc.zip`. It writes the stack's song scripts and sound headers to `src/hypercard/stack.json`, and the 8-bit samples to `public/sounds.bin`. HyperCard's own Harpsichord, Boing and flute come along, so edited scripts can `play "harpsichord"`.

In the browser, `src/hypercard/hypertalk.js` runs a script's `mouseUp` handler, and `src/hypercard/sound.js` works out the Sound Manager commands HyperCard Player 2.4.1 sends for each note. `src/hypercard/player.js` keeps about a second of those commands queued in `public/sound-manager.js`, an AudioWorklet that behaves like the Apple Sound Chip's sampled-sound synthesizer under System 6, with the Mac Plus synthesizer's fade between notes, followed by the color Mac's 7.5 kHz output filter.

All of it follows HyperCard's and the System's own 68000 code and Apple's hardware documentation. HyperCard's timing was checked against Mini vMac recordings of every song, made on a Mac Plus. The evidence is in `tools/FINDINGS.md`. To re-run the comparison, use `node tools/render.mjs` and `tools/compare.py`.

## Build it yourself

- vue-cli project setup: `yarn`
- Compiles and hot-reloads for development: `yarn serve`
- Compiles and minifies for production: `yarn build`
- Shared songs: `worker/` is a Cloudflare Worker that serves the build and keeps shared songs in a D1 database. Run `npx wrangler dev` in `worker/` beside `yarn serve`, which passes `/api` to it.

I ❤️ TMBG. (Please play some John Henry shows!)
