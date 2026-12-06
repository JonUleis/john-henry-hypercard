import { run } from "./hypertalk";
import { MAC_RATE, framesOf, indexSounds, toCommands } from "./sound";
import stack from "./stack.json";

export const sounds = indexSounds(stack.sounds);

// Seconds of notes kept queued past the one sounding, so the script runs only
// a little ahead of what you hear.
const LOOKAHEAD = 1;
// A listening level. On the Mac it was the Sound control panel's eight-step
// analog setting (3, medium, by default), whose curve isn't documented.
const VOLUME = 0.6;

export default class Player {
  constructor() {
    this.session = null;
    this.sessions = 0;
    this.notes = 0;
    this.draw = this.draw.bind(this);
  }

  // Has to run inside the click that starts playback, or browsers keep the
  // audio muted.
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      // Play through the iPhone silent switch
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    }
    if (!this.ready) {
      // A failed load is tried again on the next click
      this.ready = this.connect().catch(error => {
        this.ready = null;
        throw error;
      });
    }
    this.ctx.resume();
  }

  async connect() {
    const response = await fetch(`${import.meta.env.BASE_URL}sounds.bin`);
    if (!response.ok) throw new Error(`sounds.bin: ${response.status}`);
    const bytes = await response.arrayBuffer();
    await this.ctx.audioWorklet.addModule(
      `${import.meta.env.BASE_URL}sound-manager.js`
    );
    this.node = new AudioWorkletNode(this.ctx, "sound-manager");
    const gain = new GainNode(this.ctx, { gain: VOLUME });
    this.node.connect(gain).connect(this.ctx.destination);
    this.node.port.onmessage = ({ data }) => this.receive(data);
    this.node.port.postMessage({ type: "samples", bytes }, [bytes]);
  }

  // The synthesizer's output, for the editor's scope to draw; there is none
  // until a first click starts the sound. The most it holds, about 0.7 s,
  // reaches back past a Bluetooth headset's latency to what is audible.
  get analyser() {
    if (!this.node) return null;
    if (!this.scope) {
      this.scope = new AnalyserNode(this.ctx, { fftSize: 32768 });
      this.node.connect(this.scope);
    }
    return this.scope;
  }

  // Whoever starts a song, and any window that joins it, hears of its notes
  // and its end through { onNote, onEnd, onError }, each optional
  async play(script, listener) {
    this.stop();
    const session = {
      id: ++this.sessions,
      source: script,
      script: run(script, sounds),
      events: new Map(),
      queued: 0,
      playhead: 0,
      started: [],
      heard: [],
      done: false,
      listeners: [listener]
    };
    this.session = session;
    try {
      await this.ready;
    } catch (e) {
      // The samples didn't download, or AudioWorklet is missing: it needs a
      // secure page (https or localhost) and a current browser
      console.error(e);
      if (this.session !== session) return;
      this.stop();
      const error = new Error("Couldn't load sound.");
      session.listeners.forEach(l => l.onError?.(error));
      return;
    }
    if (this.session !== session) return;
    this.pump();
    this.frame = requestAnimationFrame(this.draw);
  }

  // Follows what is playing, if it is this very script, from its first note,
  // so the listener catches up to the one sounding as if it had been there
  join(script, listener) {
    const s = this.session;
    if (!s || s.source !== script) return false;
    s.listeners.push(listener);
    s.heard.forEach(event => listener.onNote?.(event));
    return true;
  }

  leave(listener) {
    const s = this.session;
    if (s) s.listeners = s.listeners.filter(l => l !== listener);
  }

  // Ends whatever is playing, and tells everyone following it
  stop() {
    if (this.node) this.node.port.postMessage({ type: "stop" });
    cancelAnimationFrame(this.frame);
    const ended = this.session;
    this.session = null;
    if (ended) ended.listeners.forEach(l => l.onEnd?.());
  }

  pump() {
    const s = this.session;
    const commands = [];
    while (!s.done && s.queued - s.playhead < LOOKAHEAD) {
      let step;
      try {
        step = s.script.next();
      } catch (error) {
        this.stop();
        s.listeners.forEach(l => l.onError?.(error));
        return;
      }
      if (step.done) {
        s.done = true;
        // Once the script is done, HyperCard disposes of the channel as soon
        // as its last command has played, cutting off anything still sounding
        commands.push({ op: "quiet", session: s.id });
        break;
      }
      const event = step.value;
      if (event.stop) {
        this.node.port.postMessage({ type: "stop" });
        commands.length = 0;
        s.playhead = s.queued;
        continue;
      }
      const id = ++this.notes;
      const group = toCommands(event, id, s.id);
      event.at = s.queued;
      event.length = framesOf(group) / MAC_RATE;
      s.queued += event.length;
      s.events.set(id, event);
      commands.push(...group);
    }
    if (commands.length) {
      this.node.port.postMessage({ type: "commands", commands });
    }
  }

  receive(msg) {
    const s = this.session;
    if (!s) return;
    if (msg.type === "start" && s.events.has(msg.id)) {
      const event = s.events.get(msg.id);
      s.events.delete(msg.id);
      s.playhead = event.at + event.length;
      s.started.push({ time: msg.time, event });
      this.pump();
    } else if (msg.type === "idle" && msg.session === s.id && s.done) {
      s.end = msg.time;
    }
  }

  // Highlights follow what is audible, not what the worklet has rendered.
  draw() {
    const s = this.session;
    if (!s) return;
    const now = this.audibleTime();
    while (s.started.length && s.started[0].time <= now) {
      const { event } = s.started.shift();
      s.heard.push(event);
      s.listeners.forEach(l => l.onNote?.(event));
    }
    if (s.end !== undefined && now >= s.end) {
      this.session = null;
      s.listeners.forEach(l => l.onEnd?.());
      return;
    }
    this.frame = requestAnimationFrame(this.draw);
  }

  audibleTime() {
    const stamp = this.ctx.getOutputTimestamp && this.ctx.getOutputTimestamp();
    // iOS Safari's stamp stays frozen near zero; no real output lags a second
    if (stamp && this.ctx.currentTime - stamp.contextTime < 1) {
      return stamp.contextTime;
    }
    return (
      this.ctx.currentTime -
      (this.ctx.outputLatency || this.ctx.baseLatency || 0)
    );
  }
}
