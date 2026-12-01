// HyperCard's sound driver: the Sound Manager commands it sends for `play`,
// in the form public/sound-manager.js runs them.

// The Mac's sound output rate, the Plus's 15.6672 MHz over 704; the Sound
// Manager computes pitch against it on the color Macs too
export const MAC_RATE = 22254.545454;
// The same rate as the Sound Manager holds it, in 16.16 fixed point
const MAC_RATE_FIXED = 0x56ee8ba3;
const ONE = 65536;
// How long a note can be, in half-milliseconds, as HyperCard pins it
export const MIN_HALF_MS = 47;
export const MAX_HALF_MS = 32767;

// HyperCard treats a sound as looped only when its loop is over 16 samples
const isLooped = sound => sound.loopEnd - sound.loopStart > 16;

// The stack's own sounds come before HyperCard's, as `play` searches them
export function indexSounds(list) {
  const sounds = {};
  list.forEach(s => {
    const name = s.name.toLowerCase();
    if (!(name in sounds)) sounds[name] = s;
  });
  return sounds;
}

// The commands for one `play` command's notes ({ midi, halfMs, amp }: MIDI 0
// for a rest, amp the note's loudness mark if it has one), one list per note
export function playCommands(sound, notes) {
  // HyperCard tracks loudness from full at each command and sends a change
  // only when a note's mark differs from what it last sent
  let sent = 255;
  const changes = notes.map(({ amp }) =>
    amp !== undefined && amp !== sent ? [{ op: "amp", amp: (sent = amp) }] : []
  );
  if (!isLooped(sound)) {
    return notes.map(({ midi, halfMs }, i) => [
      ...changes[i],
      { op: midi ? "note" : "rest", midi, halfMs }
    ]);
  }
  // HyperCard reads a looped sound's notes one ahead, so a loudness change
  // goes out with the note before it
  return notes.map((note, i) => [
    ...(i ? [] : changes[0]),
    ...(changes[i + 1] || []),
    ...loopedNote(sound, notes, i)
  ]);
}

// A looped sound slurs from one pitch to the next, and ends each phrase early,
// leaving the rest of its time for the sample past the loop
function loopedNote(sound, notes, i) {
  const { midi, halfMs } = notes[i];
  if (!midi) return [{ op: "rest", halfMs }];
  const previous = i ? notes[i - 1].midi : -1;
  const following = notes[i + 1];
  const slur = previous > 0 && previous !== midi;
  const phrased = following && following.midi !== midi;
  // Rounded: truncating puts A Self Called Nowhere 40 ms behind its Mini vMac
  // recording, against 10 ms
  const fixed = n => Math.round(n * ONE) / ONE;
  const hold = phrased
    ? halfMs
    : Math.max(
        MIN_HALF_MS,
        Math.round(halfMs * fixed(sound.loopEnd / sound.length))
      );
  const commands = slur
    ? [
        { op: "rate", midi },
        { op: "wait", halfMs: hold }
      ]
    : [{ op: "note", midi, halfMs: hold }];
  if (phrased) return commands;
  const tail = Math.round(
    halfMs * fixed((sound.length - sound.loopEnd) / sound.length)
  );
  if (tail > 1) commands.push({ op: "rest", halfMs: tail });
  return commands;
}

const toFrames = halfMs => Math.round((halfMs * MAC_RATE) / 2000);

// The synth's 16.16 fixed-point step through a sample for one output frame
function step(sound, midi) {
  const natural = (sound.rate * ONE) / MAC_RATE_FIXED;
  return Math.round(natural * 2 ** ((midi - sound.baseNote) / 12) * ONE);
}

function voice(sound, midi) {
  return {
    offset: sound.offset,
    length: sound.length,
    step: step(sound, midi),
    looped: isLooped(sound),
    loopStart: sound.loopStart,
    loopEnd: sound.loopEnd
  };
}

function worklet(sound, c) {
  switch (c.op) {
    case "note":
      return { op: c.op, ...voice(sound, c.midi), frames: toFrames(c.halfMs) };
    case "buffer": {
      const v = { ...voice(sound, 60), looped: false };
      return { op: c.op, ...v, frames: Math.ceil((v.length * ONE) / v.step) };
    }
    case "rate":
      return { op: c.op, step: step(sound, c.midi) };
    case "amp":
      return { op: c.op, amp: c.amp };
    case "quiet":
      return { op: c.op };
    default:
      return { op: c.op, frames: toFrames(c.halfMs) };
  }
}

// One note's commands for the worklet. The first carries the note's id, so the
// worklet can report when it starts.
export function toCommands({ sound, commands }, id, session) {
  const out = commands.map(c => worklet(sound, c));
  out[0] = { ...out[0], id, session };
  return out;
}

export const framesOf = commands =>
  commands.reduce((sum, c) => sum + (c.frames || 0), 0);
