/* global sampleRate, currentTime */
// A sound channel as System 6's Sound Manager ran it on a color Macintosh with
// the Apple Sound Chip, fed the commands HyperCard sends (see
// tools/FINDINGS.md). The sampled-sound synthesizer steps through 8-bit
// samples at 22,254.5 Hz with a 16.16 fixed-point phase, interpolating
// linearly from the previous sample, then maps each value through the
// channel's volume table. A note sounds until the next command: a looped sound
// keeps wrapping between its loop points until a rest releases it to play on
// to the end of the sample. A note that starts over a sounding one fades it out
// first, as the Mac Plus synthesizer does; the color Mac's cuts it off with a
// click wherever the wave happens to be. Output is held between Mac samples up to the
// device rate, then low-passed at 7.5 kHz: Apple puts the ASC sound system's
// useful bandwidth there, set by the analog filter in its Sony sound chips
// (Guide to the Macintosh Family Hardware, 1990, ch. 13). The guide doesn't
// give the filter's order, so it is modeled as 2-pole.

const MAC_RATE = 22254.545454;
const BANDWIDTH = 7500;
// The Plus synth's fade: 7 passes of 8 samples, then 2 silent ones. Within a
// pass, the extra shifts added to each sample: 1.75, 1.75, 1.5, 1.5, 1.25, 1.25, 1, 1
const FADE = 7 * 8;
const GAP = 2;
const WEIGHTS = [[1, 2], [1, 2], [1], [1], [2], [2], [], []];

// A 2-pole Butterworth low-pass at `cutoff` Hz for the given sample rate. A
// device rate too low to carry the cutoff already band-limits on its own.
function lowPass(cutoff, rate) {
  if (cutoff >= rate * 0.45) {
    return { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  const w = (2 * Math.PI * cutoff) / rate;
  const alpha = Math.sin(w) / Math.SQRT2;
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  return {
    b0: (1 - cos) / 2 / a0,
    b1: (1 - cos) / a0,
    b2: (1 - cos) / 2 / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0
  };
}

class SoundManager extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bytes = new Uint8Array(0);
    this.queue = [];
    this.voice = null;
    this.fade = null;
    this.volume = null;
    this.remaining = 0;
    this.held = 0;
    this.phase = 0;
    this.session = null;
    this.filter = lowPass(BANDWIDTH, sampleRate);
    this.port.onmessage = ({ data }) => this.receive(data);
  }

  receive(msg) {
    if (msg.type === "samples") {
      this.bytes = new Uint8Array(msg.bytes);
    } else if (msg.type === "commands") {
      this.queue.push(...msg.commands);
    } else if (msg.type === "stop") {
      this.queue = [];
      this.quiet();
    }
  }

  // A fresh channel: silent, with its volume table back to passing samples through
  quiet() {
    this.voice = null;
    this.fade = null;
    this.volume = null;
    this.remaining = 0;
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const step = MAC_RATE / sampleRate;
    for (let i = 0; i < out[0].length; i++) {
      this.phase += step;
      while (this.phase >= 1) {
        this.phase -= 1;
        this.held = this.tick(i);
      }
      out[0][i] = this.filtered(this.held);
    }
    for (let c = 1; c < out.length; c++) out[c].set(out[0]);
    return true;
  }

  tick(i) {
    while (this.remaining <= 0 && this.queue.length) {
      this.run(this.queue.shift(), i);
    }
    if (this.remaining <= 0 && this.session !== null) {
      this.port.postMessage({
        type: "idle",
        session: this.session,
        time: this.now(i)
      });
      this.session = null;
    }
    if (this.remaining > 0) this.remaining--;
    return this.sample();
  }

  run(cmd, i) {
    if (cmd.session) this.session = cmd.session;
    if (cmd.id) {
      this.port.postMessage({ type: "start", id: cmd.id, time: this.now(i) });
    }
    switch (cmd.op) {
      case "note":
      case "freq":
      case "buffer":
        // A note arriving mid-fade replaces only the one waiting behind it
        if (cmd.op === "buffer") this.fade = null;
        else if (this.voice && !this.fade) {
          this.fade = { voice: this.voice, n: 0 };
        }
        this.voice = {
          ...cmd,
          k: 0,
          frac: 0,
          prev: this.byte(cmd, 0),
          releasing: false
        };
        break;
      case "rate":
        if (this.voice) this.voice.step = cmd.step;
        break;
      case "rest":
        if (this.voice) this.voice.releasing = true;
        break;
      case "amp":
        this.volume = Math.min(cmd.amp, 255);
        break;
      case "quiet":
        this.quiet();
        break;
    }
    if (cmd.frames !== undefined) this.remaining = cmd.frames;
  }

  filtered(x) {
    const f = this.filter;
    const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
    f.x2 = f.x1;
    f.x1 = x;
    f.y2 = f.y1;
    f.y1 = y;
    return y;
  }

  byte(v, k) {
    return this.bytes[v.offset + Math.min(k, v.length - 1)];
  }

  sample() {
    if (this.fade) return this.faded();
    const v = this.voice;
    if (!v) return 0;
    const looping = v.looped && !v.releasing;
    if (v.k >= (looping ? v.loopEnd : v.length)) {
      if (!looping) {
        this.voice = null;
        return 0;
      }
      v.k = v.loopStart;
    }
    // The synth halves the fraction before multiplying, dropping its low bit
    const cur = this.byte(v, v.k);
    const x = v.prev + (((cur - v.prev) * (v.frac & ~1)) >> 16);
    const k = v.k;
    this.advance(v);
    if (v.k !== k) v.prev = this.byte(v, v.k - 1);
    return this.output(x);
  }

  advance(v) {
    v.frac += v.step;
    v.k += v.frac >>> 16;
    v.frac &= 0xffff;
  }

  // The old note plays on uninterpolated, each pass at half the last, with
  // truncating shifts, unless its sample runs out first. The new note's
  // duration runs on meanwhile.
  faded() {
    const f = this.fade;
    const v = f.voice;
    const end = v.looped && !v.releasing ? v.loopEnd : v.length;
    if (f.n === FADE + GAP || (f.n < FADE && v.k >= end)) {
      this.fade = null;
      return this.sample();
    }
    const n = f.n++;
    if (n >= FADE) return this.output(128);
    const s = (this.byte(v, v.k) - 128) >> ((n >> 3) + 1);
    const x = WEIGHTS[n & 7].reduce((sum, shift) => sum + (s >> shift), s);
    this.advance(v);
    return this.output(128 + x);
  }

  output(x) {
    if (this.volume !== null) x = 128 + (((x - 128) * this.volume) >> 8);
    return (x - 128) / 128;
  }

  now(i) {
    return currentTime + i / sampleRate;
  }
}

registerProcessor("sound-manager", SoundManager);
