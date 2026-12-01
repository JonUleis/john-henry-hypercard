# john-henry-hypercard

Web recreation of the They Might Be Giants _John Henry_ HyperCard stack, originally authored by John Linnell and [released on alt.music.tmbg](https://groups.google.com/d/msg/alt.music.tmbg/0Io_rCkgQcA/pYldG5Be790J) in May 1994.

Initially developed October 2019 by [Jon Uleis](https://jonuleis.com) with updates in November 2026.

## Links

**Check it out**  
🎸 https://johnhenry.tmbg.app/

**Original HyperCard stack** (thanks [Mike Buffington](http://mikebuffington.net/))  
🎵 https://johnhenry.tmbg.app/hc.zip

**2004 Flash port by Bryce Hurst**  
🎹 http://tmbg.bryceland.com/JHstack.php

## Technologies used

### Software

- [Mini vMac](https://www.gryphel.com/c/minivmac/) - Macintosh emulator
- [ImageOptim](https://imageoptim.com/mac) - lossless PNG compressor
- Adobe Photoshop CC
- Visual Studio Code
- This project is tested with BrowserStack

### In the build

- [Vue](https://vuejs.org/) 3 and [Vite](https://vite.dev/)
- Chicago, Geneva, Times and Monaco - Apple's System 6 bitmap fonts, rebuilt as webfonts
- [ismobilejs](https://npmjs.com/package/ismobilejs) - In-browser device detection library

## How the audio works

The stack's song scripts, sound headers and 8-bit samples were exported from the original disk image. Audio is played through an AudioWorklet in realtime that behaves like the Apple Sound Chip's sampled-sound synthesizer under System 6, with the Mac Plus synthesizer's fade between notes, followed by the color Mac's 7.5 kHz output filter.

## Build it yourself

- Install: `yarn`
- Develop with hot reload: `yarn serve`
- Build for production into `dist/`: `yarn build`

I ❤️ TMBG. (Please play some John Henry shows!) (EDIT: They kinda did!)
