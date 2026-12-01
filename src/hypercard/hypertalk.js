// The slice of HyperTalk the John Henry stack is written in: handlers, globals,
// `put`, `send`, calling a handler by name, and `play`, which follows HyperCard
// Player 2.4.1's own code.

import { MAX_HALF_MS, MIN_HALF_MS, playCommands } from "./sound.js";

class HyperTalkError extends Error {
  constructor(message, at) {
    super(message);
    this.at = at;
  }
}

const UNITS = { w: 384, h: 192, q: 96, s: 24, t: 12, x: 6 };
const EIGHTH = 48;
const DEFAULT_TEMPO = 120;
const pin = (n, low, high) => Math.min(high, Math.max(low, n));

export function parse(script) {
  const lines = [];
  let offset = 0;
  for (const text of script.split("\n")) {
    const comment = text.indexOf("--");
    const code = comment < 0 ? text : text.slice(0, comment);
    const tokens = [];
    const word = /[^\s"]+/g;
    let m;
    while ((m = word.exec(code))) {
      const start = offset + m.index;
      tokens.push({ text: m[0], start, end: start + m[0].length });
    }
    lines.push({ start: offset, end: offset + text.length, tokens });
    offset += text.length + 1;
  }

  const handlers = {};
  let open = null;
  for (const line of lines) {
    const [first, second] = line.tokens;
    const keyword = first && first.text.toLowerCase();
    if (!open && keyword === "on" && second) {
      open = {
        name: second.text.toLowerCase(),
        written: second.text,
        start: line.start,
        body: []
      };
    } else if (
      open &&
      keyword === "end" &&
      second &&
      second.text.toLowerCase() === open.name
    ) {
      open.end = line.end;
      handlers[open.name] = open;
      open = null;
    } else if (open) {
      open.body.push(line);
    }
  }
  if (open) {
    throw new HyperTalkError(`Expected "end ${open.name}"`, offset - 1);
  }
  return { lines, handlers };
}

// HyperCard's script editor indents each handler's body by two spaces as it
// opens a script, so the stack's flush-left scripts read indented there
export function format(script) {
  let open = null;
  return script
    .split("\n")
    .map(line => {
      const text = line.trim();
      const [first, second] = text.toLowerCase().split(/\s+/);
      if (!open && (first === "on" || first === "function") && second) {
        open = second;
        return text;
      }
      if (open && first === "end" && second === open) {
        open = null;
        return text;
      }
      return open && text ? `  ${text}` : text;
    })
    .join("\n");
}

// The note names, from C, as HyperCard reads them
export const PITCHES = "C C# D D# E F F# G G# A A# B".split(" ");

const freshNotes = () => ({ octave: 4, semitone: 0, units: 96 });

// HyperCard never rejects a note: characters it doesn't know are skipped.
// Octave, semitone and duration carry over between the notes of one command,
// and MIDI note 0 is a rest.
function readNote(text, state) {
  const numeric = /^[0-9]/.test(text);
  let number = 0;
  let units = 0;
  let rest = false;
  let fortes = 0;
  let pianos = 0;
  let mezzo = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i].toLowerCase();
    if (numeric && !units && c >= "0" && c <= "9") {
      number = number * 10 + Number(c);
      continue;
    }
    // b, e and f name a note only as the first character; f is forte after it
    const first = i === 0;
    switch (c) {
      case "#":
        state.semitone++;
        break;
      case ".":
        units = Math.trunc((units * 3) / 2);
        break;
      case "3":
        if (units) units = Math.trunc((units * 2) / 3);
        else state.octave = 3;
        break;
      case "0":
      case "1":
      case "2":
      case "4":
      case "5":
      case "6":
      case "7":
        state.octave = Number(c);
        break;
      case "a":
        state.semitone = 9;
        break;
      case "b":
        if (first) state.semitone = 11;
        else state.semitone--;
        break;
      case "c":
        state.semitone = 0;
        break;
      case "d":
        state.semitone = 2;
        break;
      case "e":
        if (first) state.semitone = 4;
        else units = EIGHTH;
        break;
      case "f":
        if (first) state.semitone = 5;
        else fortes++;
        break;
      case "g":
        state.semitone = 7;
        break;
      case "m":
        mezzo = true;
        break;
      case "p":
        pianos++;
        break;
      case "r":
        rest = true;
        break;
      default:
        if (UNITS[c]) units = UNITS[c];
    }
  }
  if (numeric) {
    state.octave = Math.trunc(number / 12) - 1;
    state.semitone = number % 12;
  }
  if (units) state.units = units;
  const midi = rest ? 0 : pin((state.octave + 1) * 12 + state.semitone, 0, 127);
  return { midi, units: state.units, amp: dynamics(pianos, fortes, mezzo) };
}

// Undocumented in HyperCard's manuals: p through pppp and f through ffff,
// with m for mezzo, as amplitudes indexed by how many p's or f's
const PIANO = [undefined, 95, 72, 40, 10];
const FORTE = [undefined, 187, 210, 233, 255];

function dynamics(pianos, fortes, mezzo) {
  if (PIANO[pianos]) return mezzo && pianos === 1 ? 118 : PIANO[pianos];
  if (FORTE[fortes]) return mezzo && fortes === 1 ? 164 : FORTE[fortes];
  return undefined;
}

const hasTempo = tokens =>
  tokens[2] && tokens[2].text.toLowerCase() === "tempo";
const noteTokens = tokens => tokens.slice(hasTempo(tokens) ? 4 : 2);

// The stack's chord samples, as their partials show: the half steps above the
// note played of the others they sound
const CHORDS = {
  trr: [4, 7],
  tr1: [4, 7],
  tr2: [4, 7],
  tmr: [3, 7],
  tm1: [3, 7],
  tm2: [3, 7],
  or5: [7],
  hp5: [7]
};

// What each word of a script is, for drawing it: the sound and notes of every
// `play`, with the pitch classes each note sounds, and every `send` or handler
// call.
export function annotate(script, sounds) {
  const { lines, handlers } = parse(script);
  const marks = [];
  for (const { tokens } of lines) {
    if (!tokens.length) continue;
    const command = tokens[0].text.toLowerCase();
    if (command === "play" && tokens[1]) {
      const name = tokens[1].text.toLowerCase();
      const sound = sounds[name];
      const above = CHORDS[name] || [];
      marks.push({ ...tokens[1], kind: "sound" });
      const state = freshNotes();
      for (const token of noteTokens(tokens)) {
        const { midi } = readNote(token.text, state);
        const rest = midi === 0 || (sound && sound.silent);
        const pitch = rest ? null : midi % 12;
        const heard = rest ? [] : [pitch, ...above.map(n => (midi + n) % 12)];
        marks.push({ ...token, kind: "note", pitch, heard });
      }
    } else if (command === "send" && tokens[1]) {
      marks.push({ start: tokens[0].start, end: tokens[1].end, kind: "call" });
    } else if (handlers[command]) {
      marks.push({ ...tokens[0], kind: "call" });
    }
  }
  return marks;
}

// Runs a handler, yielding each note `play` asks for along with the Sound
// Manager commands HyperCard sends for it. Playback pulls notes only as fast
// as it needs them, as HyperCard's script ran on ahead until its sound queue
// was full.
export function* run(script, sounds, entry = "mouseUp") {
  const { handlers } = parse(script);
  const globals = {};
  let calls = 0;

  function* call(name, stack, from) {
    const handler = handlers[name.toLowerCase()];
    if (!handler) {
      throw new HyperTalkError(`Can't understand "${name}".`, from.start);
    }
    // HyperCard's own limit isn't known; 32 calls is far deeper than any song
    // goes
    if (stack.length > 32) {
      throw new HyperTalkError("Too much recursion.", from.start);
    }
    const frames = [
      ...stack,
      { id: ++calls, start: handler.start, end: handler.end, from }
    ];
    const locals = {};
    const declared = new Set();
    const read = token => {
      const name = token.text.toLowerCase();
      if (declared.has(name)) return name in globals ? globals[name] : "";
      // An unset HyperTalk variable reads as its own name
      return name in locals ? locals[name] : token.text;
    };

    for (const { tokens } of handler.body) {
      if (!tokens.length) continue;
      const [command, ...args] = tokens;
      switch (command.text.toLowerCase()) {
        case "global":
          args.forEach(t => declared.add(t.text.toLowerCase()));
          break;
        case "put": {
          if (args.length !== 3 || args[1].text.toLowerCase() !== "into") {
            throw new HyperTalkError(
              `Can't understand arguments of "put".`,
              command.start
            );
          }
          const target = args[2].text.toLowerCase();
          (declared.has(target) ? globals : locals)[target] = read(args[0]);
          break;
        }
        case "send":
          if (!args[0]) {
            throw new HyperTalkError(
              `Can't understand arguments of "send".`,
              command.start
            );
          }
          yield* call(args[0].text, frames, {
            start: command.start,
            end: args[0].end
          });
          break;
        case "play":
          yield* play(tokens, read, frames);
          break;
        default:
          yield* call(command.text, frames, command);
      }
    }
  }

  function* play(tokens, read, frames) {
    const name = tokens[1];
    if (!name) {
      throw new HyperTalkError(
        `Can't understand arguments of "play".`,
        tokens[0].start
      );
    }
    if (name.text.toLowerCase() === "stop") {
      yield { stop: true };
      return;
    }
    // HyperCard only sets `the result` to "Couldn't load sound" and carries on
    const sound = sounds[name.text.toLowerCase()];
    if (!sound) return;

    let tempo = DEFAULT_TEMPO;
    if (hasTempo(tokens)) {
      const value = tokens[3] ? read(tokens[3]) : "";
      tempo = Number(value);
      if (value === "" || !Number.isInteger(tempo)) {
        throw new HyperTalkError(
          "Expected integer here.",
          (tokens[3] || tokens[2]).start
        );
      }
      if (tempo <= 0) tempo = DEFAULT_TEMPO;
    }

    const event = (token, midi, commands) => ({
      sound,
      midi,
      token,
      soundToken: name,
      stack: frames,
      commands
    });

    const noteWords = noteTokens(tokens);
    if (!noteWords.length) {
      // HyperCard's bufferCmd asks the Sound Manager for middle C
      yield event(name, 60, [{ op: "buffer" }]);
      return;
    }
    const state = freshNotes();
    const notes = noteWords.map(token => {
      const { midi, units, amp } = readNote(token.text, state);
      const halfMs = pin(
        Math.trunc((1250 * units) / tempo),
        MIN_HALF_MS,
        MAX_HALF_MS
      );
      return { token, midi, halfMs, amp };
    });
    const commands = playCommands(sound, notes);
    for (let i = 0; i < notes.length; i++) {
      yield event(notes[i].token, notes[i].midi, commands[i]);
    }
  }

  if (handlers[entry.toLowerCase()]) yield* call(entry, [], null);
}
