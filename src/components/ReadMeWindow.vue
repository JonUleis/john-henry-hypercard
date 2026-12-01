<template>
  <document-window>
    <p>
      This recreation of the John Henry HyperCard stack was initially built in
      2019. Until 2026, each song played back a recording taken of the original
      HyperCard file with the Mini&nbsp;vMac emulator. Now the buttons play John
      Linnell's scripts as they're written, note by note, the way HyperCard
      played them on the Macs of the time.
    </p>
    <p>
      The icons on this desktop are a 2026 update, adding things that weren't in
      the stack They Might Be Giants released in 1994.
    </p>
    <p>
      <b>Script Editor</b> shows the HyperTalk scripts Linnell wrote for each
      song, in a copy of HyperCard's script editor, with some playback features:
      each note lights up as it sounds, and a scope draws the sound. Copy one of
      the John Henry songs to edit it, or press New to start from scratch. Songs
      of yours stay in this browser and can be renamed or deleted, and the song
      menu imports them from text files. Share gives a song of yours a link that
      opens it here, passes on the link of one shared with you, or saves it as a
      text file.
    </p>
    <p>
      <b>Samples</b> lets you hear the raw sounds Linnell built the songs from,
      each at its original pitch, with a note about each and lists of the songs
      that used it.
    </p>
    <p>
      <b>Instructions</b> explains how to write songs in HyperTalk, the language
      these scripts are written in.
    </p>
    <p>Jon Uleis (CapitalQ), 2026</p>
  </document-window>
</template>

<script>
import DocumentWindow from "./DocumentWindow.vue";

export default {
  name: "ReadMeWindow",
  components: { DocumentWindow },
  // Where it opens on the stage
  frame: { x: 40, y: 30, w: 360, h: 260 }
};
</script>
