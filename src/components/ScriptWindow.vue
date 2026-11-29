<template>
  <div class="script-window">
    <div class="script-window__title">
      <button
        class="script-window__close"
        aria-label="Close"
        @click="$emit('close')"
      />
      <span>Script of card button id {{ song.id }} = "{{ song.name }}"</span>
      <i class="script-window__zoom" aria-hidden="true" />
    </div>

    <div class="script-window__head">
      <span v-if="menu" class="head__band" />
      <span class="head__label" :style="at(14, 26)"
        ><span>Length: {{ length }}</span></span
      >
      <span class="head__label" :class="{ 'is-open': menu }" :style="at(214, 7)"
        ><span>Handlers:</span></span
      >
      <button
        class="popup"
        :style="at(266, 6)"
        aria-label="Handlers"
        :disabled="!handlers.length"
        @pointerdown.prevent="openMenu"
      >
        <svg class="popup__triangle" viewBox="0 0 7 4" :style="at(5, 4)">
          <path :d="$options.chrome.triangle" />
        </svg>
      </button>
      <ul
        v-if="menu"
        class="popup-menu"
        role="menu"
        :style="at(266, 6 - menu.current * 12)"
      >
        <li
          v-for="(handler, i) in handlers"
          :key="handler.name"
          role="menuitem"
          :class="{
            'is-current': i === menu.current,
            'is-hover': i === menu.hover
          }"
          @pointerenter="menu.hover = i"
          @pointerup="jump(handler)"
        >
          {{ handler.written }}
        </li>
      </ul>
    </div>

    <div class="script-window__body">
      <div ref="scroller" class="script" @scroll="measure" @wheel="wheel">
        <div ref="page" class="script__page">
          <div class="script__rows" aria-hidden="true">
            <i v-for="n in rows" :key="n" />
          </div>
          <pre class="script__text" aria-hidden="true" v-html="html" />
          <textarea
            ref="input"
            class="script__input"
            :value="script"
            name="script"
            aria-label="Script"
            wrap="off"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            @input="edit"
          />
        </div>
      </div>

      <div
        class="scrollbar scrollbar--y"
        :class="{ 'scrollbar--idle': !scroll.y }"
      >
        <button
          class="scrollbar__arrow"
          aria-label="Scroll up"
          @pointerdown.prevent="hold(-1, 'y')"
        >
          <svg viewBox="0 0 14 14">
            <path class="arrow__inside" :d="$options.chrome.up.interior" />
            <path :d="$options.chrome.up.frame" />
          </svg>
        </button>
        <div
          ref="trackY"
          class="scrollbar__track"
          @pointerdown="page($event, 'y')"
        >
          <div
            v-if="scroll.y"
            class="scrollbar__thumb"
            :style="{ top: `calc(${thumb.y} * (100% - 1.6em))` }"
            @pointerdown.stop="drag($event, 'y')"
          />
        </div>
        <button
          class="scrollbar__arrow"
          aria-label="Scroll down"
          @pointerdown.prevent="hold(1, 'y')"
        >
          <svg viewBox="0 0 14 14">
            <path class="arrow__inside" :d="$options.chrome.down.interior" />
            <path :d="$options.chrome.down.frame" />
          </svg>
        </button>
      </div>
    </div>

    <div class="script-window__extras">
      <ol class="legend" aria-hidden="true">
        <li
          v-for="(name, pitch) in $options.pitches"
          :key="name"
          :class="[`p${pitch}`, { 'is-current': pitch === currentPitch }]"
        >
          {{ name }}
        </li>
      </ol>
      <button class="mac-btn" @click="playing ? stop() : play()">
        {{ playing ? "Stop" : "Play" }}
      </button>
      <button class="mac-btn" :disabled="script === original" @click="revert">
        Revert
      </button>
    </div>

    <div
      class="scrollbar scrollbar--x"
      :class="{ 'scrollbar--idle': !scroll.x }"
    >
      <button
        class="scrollbar__arrow"
        aria-label="Scroll left"
        @pointerdown.prevent="hold(-1, 'x')"
      >
        <svg viewBox="0 0 14 14">
          <path class="arrow__inside" :d="$options.chrome.left.interior" />
          <path :d="$options.chrome.left.frame" />
        </svg>
      </button>
      <div
        ref="trackX"
        class="scrollbar__track"
        @pointerdown="page($event, 'x')"
      >
        <div
          v-if="scroll.x"
          class="scrollbar__thumb"
          :style="{ left: `calc(${thumb.x} * (100% - 1.6em))` }"
          @pointerdown.stop="drag($event, 'x')"
        />
      </div>
      <button
        class="scrollbar__arrow"
        aria-label="Scroll right"
        @pointerdown.prevent="hold(1, 'x')"
      >
        <svg viewBox="0 0 14 14">
          <path class="arrow__inside" :d="$options.chrome.right.interior" />
          <path :d="$options.chrome.right.frame" />
        </svg>
      </button>
      <svg class="script-window__size" viewBox="0 0 14 14" aria-hidden="true">
        <path :d="$options.chrome.size" />
      </svg>
    </div>

    <mac-alert
      ref="alert"
      :message="error ? error.message : ''"
      @close="dismiss"
    />
  </div>
</template>

<script>
import art from "../hypercard/art.json";
import { annotate, format, parse } from "../hypercard/hypertalk";
import { sounds } from "../hypercard/player";
import at from "../at";
import MacAlert from "./MacAlert.vue";

// Touch screens can cancel a press instead of lifting it
const onRelease = done => {
  const end = () => {
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    done();
  };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
};

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const escape = text => text.replace(/[&<>]/g, c => ESCAPES[c]);
const lineOf = (text, offset) => text.slice(0, offset).split("\n").length - 1;

// What each scroll bar reads and moves, and the step its arrows take
const AXES = {
  y: {
    offset: "scrollTop",
    size: "scrollHeight",
    client: "clientHeight",
    thumb: "offsetHeight",
    track: "trackY",
    unit: "line"
  },
  x: {
    offset: "scrollLeft",
    size: "scrollWidth",
    client: "clientWidth",
    thumb: "offsetWidth",
    track: "trackX",
    unit: "char"
  }
};

export default {
  name: "ScriptWindow",
  components: { MacAlert },
  pitches: "C C# D D# E F F# G G# A A# B".split(" "),
  chrome: art.chrome,
  props: {
    song: { type: Object, required: true },
    script: { type: String, required: true },
    player: { type: Object, required: true }
  },
  data() {
    return {
      playing: false,
      error: null,
      // Text offsets of what is sounding, for highlighting
      current: null,
      activeSound: null,
      activeCalls: [],
      played: {},
      scroll: { x: false, y: false },
      thumb: { x: 0, y: 0 },
      menu: null
    };
  },
  computed: {
    original() {
      return format(this.song.script);
    },
    length() {
      return this.script.length.toLocaleString("en-US");
    },
    rows() {
      return this.script.split("\n").length;
    },
    handlers() {
      try {
        return Object.values(parse(this.script).handlers).sort(
          (a, b) => a.start - b.start
        );
      } catch (e) {
        return [];
      }
    },
    marks() {
      try {
        return annotate(this.script, sounds);
      } catch (e) {
        return [];
      }
    },
    html() {
      let html = "";
      let at = 0;
      for (const mark of this.marks) {
        html += escape(this.script.slice(at, mark.start));
        html += `<span class="${this.classes(mark)}">${escape(
          this.script.slice(mark.start, mark.end)
        )}</span>`;
        at = mark.end;
      }
      // The trailing space gives a final empty line the height the textarea gives it
      return html + escape(this.script.slice(at)) + " ";
    },
    currentPitch() {
      const mark = this.marks.find(m => m.start === this.current);
      return mark ? mark.pitch : null;
    }
  },
  created() {
    // The handler a `send` is running, with the rows it spans
    this.section = null;
    this.wheeled = { x: 0, y: 0 };
    this.still = matchMedia("(prefers-reduced-motion: reduce)");
  },
  mounted() {
    // HyperCard indents a script as it opens it in the editor, and puts the
    // insertion point at its start
    const formatted = format(this.script);
    if (formatted !== this.script) this.$emit("update:script", formatted);
    this.layout();
    this.resized = new ResizeObserver(this.layout);
    // The page grows when Monaco 9 arrives, which may be after it opens
    [this.$refs.scroller, this.$refs.page].forEach(el =>
      this.resized.observe(el)
    );
    this.$nextTick(() => {
      this.$refs.input.setSelectionRange(0, 0);
      this.play();
    });
  },
  beforeDestroy() {
    this.resized.disconnect();
    this.player.stop();
    this.release();
    this.closeMenu();
  },
  watch: {
    script() {
      this.$nextTick(this.measure);
    }
  },
  methods: {
    at,
    classes(mark) {
      if (mark.kind === "note") {
        const state =
          mark.start === this.current
            ? " is-current"
            : this.played[mark.start]
            ? " is-played"
            : "";
        return `note p${mark.pitch === null ? "r" : mark.pitch}${state}`;
      }
      const active =
        mark.kind === "sound"
          ? mark.start === this.activeSound
          : this.activeCalls.includes(mark.start);
      return active ? `${mark.kind} is-active` : mark.kind;
    },

    play() {
      this.player.unlock();
      this.reset();
      this.played = {};
      this.seen = new Set();
      this.playing = true;
      this.player.play(this.script, {
        onNote: this.onNote,
        onEnd: this.finish,
        onError: error => {
          this.finish();
          this.error = error;
          this.$refs.alert.open();
        }
      });
    },
    stop() {
      this.player.stop();
      this.finish();
    },
    finish() {
      this.playing = false;
      this.reset();
    },
    reset() {
      this.current = null;
      this.activeSound = null;
      this.activeCalls = [];
      this.section = null;
    },

    onNote(event) {
      const played = { ...this.played };
      // Each fresh call of a handler starts its words over, like a new verse
      for (const frame of event.stack) {
        if (this.seen.has(frame.id)) continue;
        this.seen.add(frame.id);
        Object.keys(played).forEach(at => {
          if (at >= frame.start && at < frame.end) delete played[at];
        });
      }
      const isNote = event.token !== event.soundToken;
      if (isNote) played[event.token.start] = true;
      this.played = played;
      this.current = isNote ? event.token.start : null;
      this.activeSound = event.soundToken.start;
      this.activeCalls = event.stack.filter(f => f.from).map(f => f.from.start);
      const inner = event.stack[event.stack.length - 1];
      if (!inner.from) this.section = null;
      else if (
        !this.section ||
        this.section.top !== lineOf(this.script, inner.start)
      ) {
        this.section = {
          top: lineOf(this.script, inner.start),
          bottom: lineOf(this.script, inner.end)
        };
      }
      this.$nextTick(this.follow);
    },

    // Brings in a sent handler that fits from its top, and holds still while
    // it plays; otherwise turns the page once the sounding note reaches the bottom
    // fifth, so the lines coming up stay readable
    follow() {
      const text = this.$refs.page;
      const el =
        text.querySelector(".is-current") ||
        text.querySelector(".sound.is-active");
      if (!el) return;
      const s = this.$refs.scroller;
      const first = Math.round(s.scrollTop / this.line);
      const shown = Math.floor((s.clientHeight - this.inset) / this.line);
      const section = this.section;
      let row = first;
      if (section && section.bottom - section.top < shown) {
        if (section.top < first || section.bottom >= first + shown) {
          row = section.top;
        }
      } else {
        const at = Math.round((el.offsetTop - this.inset) / this.line);
        if (at < first || at > first + shown * 0.8) {
          row = Math.round(at - shown / 3);
        }
      }
      row = Math.max(0, row);
      // Lines don't wrap, so a note may also sit off to one side
      const x = el.offsetLeft;
      let left = s.scrollLeft;
      if (x < left || x + el.offsetWidth > left + s.clientWidth) {
        left = Math.max(0, x - s.clientWidth / 3);
        left = Math.round(left / this.char) * this.char;
      }
      if (row === first && left === s.scrollLeft) return;
      const behavior = this.still.matches ? "auto" : "smooth";
      s.scrollTo({ top: row * this.line, left, behavior });
    },

    edit(e) {
      if (this.playing) this.stop();
      this.played = {};
      this.$emit("update:script", e.target.value);
    },
    revert() {
      this.stop();
      this.played = {};
      this.$emit("update:script", this.original);
    },

    // HyperCard selects the line it couldn't run
    dismiss() {
      if (!this.error) return;
      const at = this.error.at;
      this.error = null;
      if (at === undefined) return;
      const input = this.$refs.input;
      const start = this.script.lastIndexOf("\n", at - 1) + 1;
      const newline = this.script.indexOf("\n", at);
      input.focus();
      input.setSelectionRange(
        start,
        newline < 0 ? this.script.length : newline
      );
    },

    // The Handlers menu opens with the handler holding the insertion point
    // over the button, and picking one scrolls it to the top
    openMenu(e) {
      // A touch holds on to the button it pressed; letting go lets a drag
      // reach the items, as a mouse does
      if (e.target.hasPointerCapture(e.pointerId)) {
        e.target.releasePointerCapture(e.pointerId);
      }
      const caret = this.$refs.input.selectionStart;
      const current = Math.max(
        0,
        this.handlers.filter(h => h.start <= caret).length - 1
      );
      this.menu = { current, hover: current };
      // The press that opened the menu lifts after this, and mustn't close it
      this.listen = setTimeout(() =>
        window.addEventListener("pointerup", this.closeMenu)
      );
    },
    closeMenu(e) {
      if (e && e.target.closest(".popup")) return;
      clearTimeout(this.listen);
      this.menu = null;
      window.removeEventListener("pointerup", this.closeMenu);
    },
    jump(handler) {
      const input = this.$refs.input;
      input.focus();
      input.setSelectionRange(handler.start, handler.start);
      this.$refs.scroller.scrollTop =
        lineOf(this.script, handler.start) * this.line;
      this.$refs.scroller.scrollLeft = 0;
      this.closeMenu();
    },

    measure() {
      const s = this.$refs.scroller;
      if (!s) return;
      for (const [axis, { size, client, offset }] of Object.entries(AXES)) {
        const range = s[size] - s[client];
        this.scroll[axis] = range > 0;
        this.thumb[axis] = range > 0 ? s[offset] / range : 0;
      }
    },
    // Metrics change only with the window's size
    layout() {
      const style = getComputedStyle(this.$refs.input);
      this.line = parseFloat(style.lineHeight);
      // Monaco 9 sets every character 6 pixels wide
      this.char = (parseFloat(style.fontSize) * 6) / 9;
      this.inset = parseFloat(getComputedStyle(this.$refs.page).paddingTop);
      this.measure();
    },
    hold(direction, axis) {
      const s = this.$refs.scroller;
      const { offset, unit } = AXES[axis];
      const step = () => {
        s[offset] += direction * this[unit];
      };
      step();
      this.release();
      this.repeat = setTimeout(() => {
        this.repeat = setInterval(step, 50);
      }, 300);
      onRelease(this.release);
    },
    // A Mac of the time scrolled only by whole lines, so a wheel or trackpad
    // steps once its movement adds up to one; phones keep their own swipe
    wheel(e) {
      if (e.ctrlKey) return;
      e.preventDefault();
      const s = this.$refs.scroller;
      for (const [axis, delta] of [["y", e.deltaY], ["x", e.deltaX]]) {
        if (!delta) continue;
        const { offset, client, unit } = AXES[axis];
        const size = this[unit];
        const scale = [1, size, s[client]][e.deltaMode];
        // A turn back starts over, rather than first paying off the way out
        const held = Math.sign(this.wheeled[axis]) === Math.sign(delta);
        const total = (held ? this.wheeled[axis] : 0) + delta * scale;
        const steps = Math.trunc(total / size);
        s[offset] += steps * size;
        this.wheeled[axis] = total - steps * size;
      }
    },
    release() {
      clearTimeout(this.repeat);
      clearInterval(this.repeat);
    },
    page(e, axis) {
      const s = this.$refs.scroller;
      const { offset, client, unit } = AXES[axis];
      const forward = this.along(e, axis).at > this.thumb[axis] ? 1 : -1;
      s[offset] += forward * (s[client] - this[unit]);
    },
    // The card turns 90° on phones held upright, so a track may run across
    // the screen, and a vertical one then runs right to left
    along(e, axis) {
      const track = this.$refs[AXES[axis].track];
      const r = track.getBoundingClientRect();
      if (r.height > r.width) {
        return { at: (e.clientY - r.top) / r.height, length: r.height };
      }
      const offset = axis === "y" ? r.right - e.clientX : e.clientX - r.left;
      return { at: offset / r.width, length: r.width };
    },
    drag(e, axis) {
      const s = this.$refs.scroller;
      const { offset, size, client } = AXES[axis];
      const start = this.along(e, axis);
      const from = s[offset];
      const thumb = e.target[AXES[axis].thumb];
      const move = m => {
        const moved = (this.along(m, axis).at - start.at) * start.length;
        s[offset] =
          from + (moved / (start.length - thumb)) * (s[size] - s[client]);
      };
      window.addEventListener("pointermove", move);
      onRelease(() => window.removeEventListener("pointermove", move));
    }
  }
};
</script>

<style lang="scss">
@import "../window";

// A popup's one-pixel shadow, set off by a pixel's gap
%popup-shadow::after {
  border: solid;
  border-width: 0 0.1em 0.1em 0;
  content: "";
  inset: 0.2em -0.2em -0.2em 0.2em;
  pointer-events: none;
  position: absolute;
}

%bare-button {
  background: none;
  border: 0;
  color: inherit;
  font: inherit;
  margin: 0;
  padding: 0;
}

// Per pitch class: its color, a shade of it readable as text on white
// (4.5:1), and the text color readable on it
$pitches: (
  0: (
    #e4002b,
    #e4002b,
    #fff
  ),
  1: (
    #f26b00,
    #c25600,
    #000
  ),
  2: (
    #d99a00,
    #9a6d00,
    #000
  ),
  3: (
    #6fa800,
    #578300,
    #000
  ),
  4: (
    #1fa339,
    #1a8930,
    #000
  ),
  5: (
    #00a38c,
    #008673,
    #000
  ),
  6: (
    #0091c7,
    #007ead,
    #000
  ),
  7: (
    #0062d1,
    #0062d1,
    #fff
  ),
  8: (
    #4a3fd6,
    #4a3fd6,
    #fff
  ),
  9: (
    #8a2be2,
    #8a2be2,
    #fff
  ),
  10: (
    #c8189e,
    #c8189e,
    #fff
  ),
  11: (
    #e0115f,
    #e0115f,
    #fff
  ),
  r: (
    #8c8c8c,
    #767676,
    #000
  )
);

// System 7's 25% gray, lined up with the window's content as QuickDraw lines
// up a pattern
$dots: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='2'%3E%3Cpath d='M0 0h1v1H0zM2 1h1v1H2z'/%3E%3C/svg%3E");

// HyperCard 2.4.1's script editor, where it opens over this stack's card;
// the strip of extras above the bottom scroll bar is this version's own
.script-window {
  background: #fff;
  border: 0.1em solid;
  box-shadow: 0.1em 0.1em #000;
  display: flex;
  flex-direction: column;
  height: 31.7em;
  left: 2em;
  position: absolute;
  text-align: left;
  top: 2.3em;
  width: 47.2em;

  &__title {
    @include title-bar;
    display: flex;
    flex: none;
    justify-content: center;
    white-space: nowrap;

    span {
      background: #fff;
      font-size: 1.2em;
      line-height: 1.25;
      margin-top: calc(0.1em / 1.2);
      padding: 0 calc(0.6em / 1.2);
      position: relative;
    }
  }

  &__close {
    @extend %bare-button;
    @include title-box;
    left: 0.8em;
    z-index: 1;

    &:active {
      background: linear-gradient(#000, #000) center / 0.3em 0.3em no-repeat
        #fff;
    }
  }

  &__zoom {
    @include zoom-box;
    right: 0.8em;
  }

  &__head {
    border-bottom: 0.1em solid;
    flex: none;
    height: 4.7em;
    position: relative;
  }

  // The text clips a little in from the window's edge, as it scrolls sideways
  &__body {
    display: flex;
    flex: 1;
    min-height: 0;
    padding-left: 1.4em;
  }

  &__extras {
    align-items: center;
    border-top: 0.1em solid;
    display: flex;
    flex: none;
    gap: 0.8em;
    height: 2.2em;
    padding: 0 0.8em;
  }

  &__size {
    border-left: 0.1em solid;
    box-sizing: content-box;
    display: block;
    flex: none;
    height: 1.4em;
    shape-rendering: crispEdges;
    width: 1.4em;
  }
}

.head__label span,
.popup-menu li {
  display: block;
  font: 0.9em / calc(12 / 9) "Geneva 9";
  white-space: nowrap;
}

.head__label {
  position: absolute;

  &.is-open {
    color: #fff;
  }
}

// The open menu's title turns over with the item under the pointer
.head__band {
  background: #000;
  height: 1.2em;
  left: 21em;
  position: absolute;
  top: 0.7em;
  width: 5.6em;
}

.popup {
  @extend %bare-button;
  @extend %popup-shadow;
  background: #fff;
  border: 0.1em solid;
  height: 1.4em;
  position: absolute;
  width: 1.9em;

  &__triangle {
    display: block;
    height: 0.4em;
    position: absolute;
    shape-rendering: crispEdges;
    width: 0.7em;
  }
}

.popup-menu {
  @extend %popup-shadow;
  background: #fff;
  border: 0.1em solid;
  list-style: none;
  margin: 0;
  padding: 0;
  position: absolute;
  z-index: 2;

  li {
    padding: 0 1em 0 calc(1.2em / 0.9);
    position: relative;

    &.is-hover {
      background: #000;
      color: #fff;
    }

    &.is-current::before {
      content: "•";
      left: calc(0.2em / 0.9);
      position: absolute;
    }
  }
}

// Scrolling stops only on whole rows, so the text keeps to the same lines
.script {
  flex: 1;
  overflow: scroll;
  scroll-padding-top: 0.3em;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  // As wide as the longest line, so scrolling sideways stops at its end
  &__page {
    min-width: 100%;
    padding: 0.3em 0.6em 0 0.5em;
    position: relative;
    width: max-content;
  }

  &__rows {
    left: 0;
    position: absolute;
    top: 0.3em;

    i {
      display: block;
      height: unquote("round(1.1em, 1px)");
      scroll-snap-align: start;
    }
  }

  &__text,
  &__input {
    font-family: "Monaco 9";
    font-size: 0.9em;
    letter-spacing: 0;
    // Whole pixels, as Safari only scrolls by whole pixels
    line-height: unquote("round(11em / 9, 1px)");
    margin: 0;
    white-space: pre;
  }

  &__text {
    pointer-events: none;
  }

  &__input {
    -webkit-user-select: text;
    background: transparent;
    border: 0;
    caret-color: #000;
    color: transparent;
    height: calc(100% - 0.3em / 0.9);
    left: calc(0.5em / 0.9);
    outline: none;
    overflow: hidden;
    padding: 0;
    position: absolute;
    resize: none;
    top: calc(0.3em / 0.9);
    user-select: text;
    width: calc(100% - 1.1em / 0.9);

    &::selection {
      background: rgba(#000, 0.25);
    }
  }

  .sound.is-active,
  .call.is-active {
    background: #000;
    color: #fff;
  }

  @each $pitch, $colors in $pitches {
    .p#{$pitch}.is-played {
      color: nth($colors, 2);
    }
  }
}

// The sounding note, in the script and in the legend
@each $pitch, $colors in $pitches {
  .p#{$pitch}.is-current {
    background: nth($colors, 1);
    color: nth($colors, 3);
  }
}

.scrollbar {
  display: flex;
  flex: none;

  &--y {
    border-left: 0.1em solid;
    flex-direction: column;
    width: 1.5em;
  }

  &--x {
    border-top: 0.1em solid;
    height: 1.5em;
  }

  &__arrow {
    @extend %bare-button;
    display: block;
    flex: none;
    touch-action: none;

    svg {
      display: block;
      height: 1.4em;
      shape-rendering: crispEdges;
      width: 1.4em;
    }

    .arrow__inside {
      fill: none;
    }

    &:active .arrow__inside {
      fill: #000;
    }
  }

  &--y &__arrow {
    height: 1.5em;

    &:first-child {
      border-bottom: 0.1em solid;
    }

    &:last-child {
      border-top: 0.1em solid;
    }
  }

  &--x &__arrow {
    width: 1.5em;

    &:first-child {
      border-right: 0.1em solid;
    }

    &:nth-child(3) {
      border-left: 0.1em solid;
    }
  }

  &__track {
    background: $dots 0 0 / 0.4em 0.2em;
    flex: 1;
    position: relative;
  }

  &--x &__track {
    background-position: 0.1em 0.1em;
  }

  &--idle &__track {
    background: #fff;
  }

  &__thumb {
    background: #fff;
    border: 0.1em solid;
    position: absolute;
    touch-action: none;
  }

  &--y &__thumb {
    height: 1.6em;
    left: 0;
    right: 0;
  }

  &--x &__thumb {
    bottom: 0;
    top: 0;
    width: 1.6em;
  }
}

.legend {
  display: flex;
  flex: 1;
  font-family: "Monaco 9";
  font-size: 0.9em;
  gap: calc(0.2em / 0.9);
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    line-height: calc(1.3em / 0.9);
    min-width: calc(1.4em / 0.9);
    padding: 0 calc(0.1em / 0.9);
    text-align: center;
  }

  @each $pitch, $colors in $pitches {
    .p#{$pitch} {
      box-shadow: inset 0 calc(-0.3em / 0.9) nth($colors, 1);
    }
  }
}
</style>
