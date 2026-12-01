<template>
  <finder-list
    label="Samples"
    :columns="$options.columns"
    :rows="$options.rows"
    order="note"
    @pick="row => $emit('play', row.key)"
  />
</template>

<script>
import art from "../hypercard/art.json";
import { PITCHES, annotate } from "../hypercard/hypertalk";
import { sounds } from "../hypercard/player";
import stack from "../hypercard/stack.json";
import FinderList from "./FinderList.vue";

// What each sound is, by ear, and for the chords by their partials: Tr and Tm
// are C major and C minor triads, R in root position and 1 and 2 inverted, and
// Or5 and Hp5 add a fifth to Or1 and HyperCard's Harpsichord. A question mark
// is a guess; JF and JL are the John speaking
const HEARD = {
  1: "ding",
  Acc: "accordion",
  Cok: "blown Coke bottle",
  En: "JF: “En”",
  Hp5: "harpsichord and a fifth",
  James: "JF: “James”",
  Kic: "kick drum",
  LSD2: "sax (when slowed)",
  Meet: "JF: “Meet”",
  Or1: "organ wave",
  Or5: "organ wave and a fifth",
  Saw: "sawtooth wave",
  Sil: "silence",
  Sna: "snare drum",
  Sor: "JF: “sor”",
  Spy: "JF: “Spy”",
  Sub: "JL: “Subliminal”",
  Tm1: "C minor, 1st inversion",
  Tm2: "C minor, 2nd inversion",
  TmR: "C minor chord",
  Tr1: "C major, 1st inversion",
  Tr2: "C major, 2nd inversion",
  TrR: "C major chord",
  Tzd: "beep",
  Win: "JL: “Window”"
};

// Sounds of a kind together, each family in its own order, and the words of
// Meet James Ensor as they're sung
const KINDS = [
  ["TrR", "Tr1", "Tr2", "TmR", "Tm1", "Tm2"],
  ["Or1", "Or5", "Saw", "Tzd", "1"],
  ["Acc", "Hp5", "LSD2", "Cok"],
  ["Kic", "Sna"],
  ["Meet", "James", "En", "Sor", "Spy", "Sub", "Win"],
  ["Sil"]
].flat();

// Each song as the site's own files named it
const SHORT = {
  "A Self Called Nowhere": "Self",
  "I Should Be Allowed To Think": "Allowed",
  "O, Do Not Forsake Me": "Forsake",
  Spy: "Spy",
  "No One Knows My Plan": "Plan",
  "Why Must I Be Sad": "Sad",
  "Meet James Ensor": "Ensor",
  "Nyquil Driver": "Nyquil",
  "Out Of Jail": "Jail",
  "Unrelated Thing": "Thing",
  Thermostat: "Thermostat",
  "Snail Shell": "Snail",
  "Stomp Box": "Stomp",
  "The End of the Tour": "Tour",
  Window: "Window",
  "Sleeping in the Flowers": "Flowers",
  "Destination Moon": "Moon",
  "Extra Savior-Faire": "Extra",
  Dirtbike: "Dirtbike",
  Subliminal: "Subliminal"
};

// The songs whose scripts play each sound, in card order, and where the first
// of them first plays it
const playedBy = {};
art.songs.forEach((song, order) => {
  const { script } = stack.songs.find(s => s.name === song.name);
  for (const mark of annotate(script, sounds)) {
    if (mark.kind !== "sound") continue;
    const name = script.slice(mark.start, mark.end).toLowerCase();
    if (!playedBy[name])
      playedBy[name] = { songs: [], first: [order, mark.start] };
    if (!playedBy[name].songs.includes(song.name)) {
      playedBy[name].songs.push(song.name);
    }
  }
});

// The stack's own sounds; HyperCard's built-in instruments are left out, as
// no song plays them
const ROWS = stack.sounds
  .filter(sound => !sound.builtIn)
  .map(sound => {
    const name = sound.name.toLowerCase();
    const { songs, first } = playedBy[name] || {
      songs: [],
      first: [Infinity, 0]
    };
    const seconds = sound.length / sound.rate;
    const note = HEARD[sound.name];
    return {
      key: sound.name,
      icon: art.waveforms[sound.name],
      title: songs.join(", "),
      // What each column sorts by, most telling first, then what it shows.
      // By use, the sounds a song shares come before its own, and a song's own
      // come in the order it plays them, so Meet James Ensor reads in order
      sorts: {
        name: [name],
        size: [-sound.length],
        length: [-seconds],
        rate: [-sound.rate],
        key: [sound.baseNote],
        note: [KINDS.indexOf(sound.name)],
        songs: [-songs.length, ...first]
      },
      cells: {
        name: sound.name,
        size: `${Math.ceil(sound.length / 1024)}K`,
        length: `${seconds.toFixed(2)} s`,
        rate: `${(sound.rate / 1000).toFixed(1)} kHz`,
        key: `${PITCHES[sound.baseNote % 12]}${
          Math.floor(sound.baseNote / 12) - 1
        }`,
        note,
        songs: songs.length ? songs.map(song => SHORT[song]).join(", ") : "—"
      }
    };
  });

export default {
  name: "SamplesWindow",
  emits: ["play"],
  components: { FinderList },
  columns: [
    { key: "name", label: "Name", x: 38, w: 64 },
    { key: "size", label: "Size", x: 104, w: 30, right: true },
    { key: "length", label: "Length", x: 138, w: 42, right: true },
    { key: "rate", label: "Rate", x: 184, w: 50, right: true },
    { key: "key", label: "Key", x: 246, w: 26 },
    { key: "note", label: "Note", x: 276, w: 116 },
    { key: "songs", label: "Used In", x: 396, w: 94 }
  ],
  rows: ROWS,
  // Where it opens on the stage, wide enough for every column and no wider
  // than the card
  frame: { x: 2, y: 60, w: 510, h: 280 }
};
</script>
