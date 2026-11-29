<template>
  <document-window>
    <h2>The play command</h2>
    <pre>play Acc tempo 185 c4q d4e e4e. rq</pre>
    <p>
      plays the sound "Acc" (accordion): middle C for a quarter note, the D
      above it for an eighth, E for a dotted eighth, then a quarter's rest.
    </p>
    <dl>
      <dt>Note</dt>
      <dd>
        <code>a</code> to <code>g</code>, then <code>#</code> for sharp or
        <code>b</code> for flat.
      </dd>
      <dt>Octave</dt>
      <dd>1 to 7. Middle C is <code>c4</code>.</dd>
      <dt>Length</dt>
      <dd>
        <code>w</code> whole, <code>h</code> half, <code>q</code> quarter,
        <code>e</code> eighth, <code>s</code> sixteenth, <code>t</code> 32nd,
        <code>x</code> 64th. A dot makes it half again as long, and
        <code>3</code> a triplet.
      </dd>
      <dt>Rest</dt>
      <dd><code>r</code>, with a length: <code>rq</code>.</dd>
      <dt>Loudness</dt>
      <dd>
        <code>p</code> for softer and <code>f</code> for louder, doubled for
        more: <code>pp</code>, <code>mf</code>, <code>ff</code>.
      </dd>
      <dt>Tempo</dt>
      <dd>Quarter notes a minute; 120 when it's left out.</dd>
    </dl>
    <p>
      An octave or length carries on to the notes after it until another one
      changes it. A number in place of a note is a MIDI note, where 60 is middle
      C. With no notes at all, the sound plays once at its own pitch.
    </p>

    <h2>More to try</h2>
    <pre>play "harpsichord" "c e g c5h"</pre>
    <p>
      plays HyperCard's own harpsichord: C, E and G as quarter notes, then the C
      above held for a half. Quotes are optional.
    </p>
    <pre>play Tzd tempo 200 eb4e eb bb3 bb</pre>
    <p>
      plays the sound "Tzd" (beep): E flat twice as eighths, then the B flat
      below it twice.
    </p>
    <pre>play Sna c4e3 c c c4q</pre>
    <p>
      plays the sound "Sna" (snare drum) as three triplet eighths and a quarter.
    </p>
    <pre>play 1 72 76 79 84</pre>
    <p>
      plays the sound "1" (ding) up a C major arpeggio by MIDI note, from the C
      above middle C.
    </p>
    <pre>play Cok c4hpp c4hff</pre>
    <p>plays the sound "Cok" (blown Coke bottle) softly, then loudly.</p>
    <pre>play Win</pre>
    <p>
      plays the sound "Win" (John Linnell saying "Window") as it was recorded.
    </p>

    <h2>The rest of a script</h2>
    <pre>on mouseUp … end mouseUp</pre>
    <p>runs when the song's button is clicked.</p>
    <pre>on part1 … end part1</pre>
    <p>
      is a handler of the script's own; <code>send part1</code>, or just
      <code>part1</code>, runs it.
    </p>
    <pre>
global tp
put 185 into tp</pre
    >
    <p>
      keeps the tempo in a variable, so every <code>play … tempo tp</code> in
      the script shares it.
    </p>
    <p>
      This version reads only the HyperTalk these twenty songs use. Anything
      else stops the script with HyperCard's own "Can't understand" alert, and
      the editor selects the line it stopped on.
    </p>
  </document-window>
</template>

<script>
import DocumentWindow from "./DocumentWindow.vue";

export default {
  name: "InstructionsWindow",
  components: { DocumentWindow },
  // Where it opens on the stage
  frame: { x: 60, y: 40, w: 360, h: 300 }
};
</script>
