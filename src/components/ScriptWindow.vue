<template>
  <div class="script-window">
    <div class="script-window__head">
      <span class="head__label" :style="at(14, 7)"><span>Name:</span></span>
      <span v-if="editable" class="head__field" :style="at(46, 5)">
        <input
          :value="song.name"
          aria-label="Name"
          maxlength="31"
          spellcheck="false"
          autocomplete="off"
          @input="$emit('rename', $event.target.value)"
          @change="$event.target.value = song.name"
        />
      </span>
      <button
        ref="songs"
        class="popup"
        :class="{ 'popup--named': !editable }"
        :style="at(songMenu.x, songMenu.y)"
        :aria-label="editable ? 'Songs' : null"
        @pointerdown.prevent="openMenu($event, 'songs')"
        @keydown.enter.space.down.prevent="openMenu($event, 'songs')"
      >
        <span v-if="!editable" class="head__label" :style="at(12, 0)">
          <span>{{ songLabel }}</span>
        </span>
        <svg
          class="popup__triangle"
          viewBox="0 0 7 4"
          :style="at(songMenu.triangle, 4)"
        >
          <path :d="$options.chrome.triangle" />
        </svg>
      </button>
      <popup-menu
        v-if="menu === 'songs'"
        :items="library"
        :current="Math.max(0, songIndex)"
        :x="songMenu.x"
        :y="songMenu.y"
        @choose="choose"
        @close="menu = null"
      />
      <span class="head__label" :style="at(210, 7)"
        ><span>Length: {{ length }}</span></span
      >
      <div class="head__handlers">
        <span v-if="menu === 'handlers'" class="head__band" />
        <span
          class="head__label"
          :class="{ 'is-open': menu === 'handlers' }"
          :style="at(0, 7)"
          ><span>Handlers:</span></span
        >
        <button
          class="popup"
          :style="at($options.handlerMenu.x, $options.handlerMenu.y)"
          aria-label="Handlers"
          :disabled="!handlers.length"
          @pointerdown.prevent="openMenu($event, 'handlers')"
          @keydown.enter.space.down.prevent="openMenu($event, 'handlers')"
        >
          <svg class="popup__triangle" viewBox="0 0 7 4" :style="at(5, 4)">
            <path :d="$options.chrome.triangle" />
          </svg>
        </button>
        <popup-menu
          v-if="menu === 'handlers'"
          :items="handlerItems"
          :current="handlerAt"
          :x="$options.handlerMenu.x"
          :y="$options.handlerMenu.y"
          @choose="jump"
          @close="menu = null"
        />
      </div>
    </div>

    <div class="script-window__body">
      <div
        ref="scroller"
        class="script"
        @pointerdown="halt"
        @touchstart.passive="halt"
      >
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
            :maxlength="$options.maxScript"
            aria-label="Script"
            wrap="off"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            :readonly="!editable"
            @input="edit"
          />
        </div>
      </div>

      <scroll-bar axis="y" :target="scroller" :step="line" @grab="halt" />
    </div>

    <div class="script-window__extras">
      <scope-screen class="script-window__scope" :player="player" />
      <div class="script-window__controls">
        <ol class="legend" aria-hidden="true">
          <li
            v-for="(name, pitch) in $options.pitches"
            :key="name"
            :class="[`p${pitch}`, { 'is-current': heard.includes(pitch) }]"
          >
            {{ name }}
          </li>
        </ol>
        <div class="script-window__buttons">
          <button class="mac-btn" @click="playing ? stop() : play()">
            {{ playing ? "Stop" : "Play" }}
          </button>
          <button class="mac-btn" @click="$emit('copy', script)">Copy</button>
          <button class="mac-btn" @click="$emit('fresh')">New</button>
          <button
            v-if="editable || song.shared"
            class="mac-btn"
            @click="$refs.share.open(link())"
          >
            Share
          </button>
          <button v-if="editable" class="mac-btn" @click="$refs.confirm.open()">
            Delete
          </button>
        </div>
      </div>
    </div>

    <div class="script-window__bottom">
      <scroll-bar axis="x" :target="scroller" :step="char" @grab="halt" />
      <size-box />
    </div>

    <mac-alert
      ref="alert"
      :message="error ? error.message : ''"
      @close="dismiss"
    />
    <share-dialog ref="share" :name="song.name" @save="download(song)" />
    <mac-alert
      ref="confirm"
      :message="`Delete “${song.name}”? This can't be undone.`"
      confirm="Delete"
      @close="yes => yes && $emit('remove')"
    />
  </div>
</template>

<script>
import art from "../hypercard/art.json";
import { PITCHES, annotate, format, parse } from "../hypercard/hypertalk";
import { sounds } from "../hypercard/player";
import { MAX_SCRIPT } from "../songs";
import { at } from "../mac";
import MacAlert from "./MacAlert.vue";
import PopupMenu from "./PopupMenu.vue";
import ScopeScreen from "./ScopeScreen.vue";
import ScrollBar from "./ScrollBar.vue";
import ShareDialog from "./ShareDialog.vue";
import { download, share } from "../share";
import SizeBox from "./SizeBox.vue";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const escape = text => text.replace(/[&<>]/g, c => ESCAPES[c]);
const lineOf = (text, offset) => text.slice(0, offset).split("\n").length - 1;
// Whether the song menu's button had the focus when a song chosen from the
// keyboard replaced the window, for the new one's button to take it back
let refocus = false;

export default {
  name: "ScriptWindow",
  emits: ["rename", "copy", "fresh", "remove", "edit", "choose"],
  components: {
    MacAlert,
    PopupMenu,
    ScopeScreen,
    ScrollBar,
    ShareDialog,
    SizeBox
  },
  pitches: PITCHES,
  maxScript: MAX_SCRIPT,
  // Where HyperCard opens it over this card, below the card's title bar, and
  // the least that keeps the strip of extras whole, in Mac pixels
  frame: { x: 21, y: 42, w: 472, h: 317 },
  smallest: { w: 470, h: 173 },
  handlerMenu: { x: 52, y: 6 },
  chrome: art.chrome,
  props: {
    song: { type: Object, required: true },
    // A song of your own; the stack's own read only
    editable: { type: Boolean, default: false },
    // The song menu's items
    library: { type: Array, required: true },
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
      scroller: null,
      // A row and a character of Monaco 9, in CSS pixels
      line: 0,
      char: 0,
      menu: null,
      handlerAt: 0
    };
  },
  computed: {
    // HyperCard indents a script as it opens it in the editor
    script() {
      return this.editable ? this.song.script : format(this.song.script);
    },
    // Rows holding nothing but a comment, which mark off a script's sections
    dividers() {
      return this.script
        .split("\n")
        .flatMap((text, row) => (/^\s*--/.test(text) ? [row] : []));
    },
    // The song's place in the song menu, whose label the pop-up shows, track
    // number and all
    songIndex() {
      return this.library.findIndex(i => i && i.value === this.song);
    },
    // A song deleted in another tab drops out of the menu while still open
    songLabel() {
      const item = this.library[this.songIndex];
      return item ? item.label : this.song.name;
    },
    // A name you can type beside an arrow box, or the stack's song named in
    // a pop-up level with Handlers; the triangle stays put either way
    songMenu() {
      return this.editable
        ? { x: 178, y: 5, triangle: 5 }
        : { x: 46, y: 6, triangle: 137 };
    },
    length() {
      return this.script.length.toLocaleString("en-US");
    },
    rows() {
      return this.script.split("\n").length;
    },
    handlerItems() {
      return this.handlers.map(h => ({ label: h.written, value: h }));
    },
    handlers() {
      try {
        return Object.values(parse(this.script).handlers).sort(
          (a, b) => a.start - b.start
        );
      } catch {
        return [];
      }
    },
    marks() {
      try {
        return annotate(this.script, sounds);
      } catch {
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
    // The pitch classes sounding, more than one when the sound is a chord
    heard() {
      const mark = this.marks.find(m => m.start === this.current);
      return mark ? mark.heard : [];
    }
  },
  created() {
    // The handler holding the sounding note, the rows it spans, whether a
    // `send` called it, and the rows of the part its comment lines mark off
    this.section = null;
    // The section the last note sounded in
    this.left = null;
    this.still = matchMedia("(prefers-reduced-motion: reduce)");
    // Following a song the card started, rather than one played here
    this.joined = false;
    this.listener = { onNote: this.onNote, onEnd: this.finish };
  },
  mounted() {
    this.scroller = this.$refs.scroller;
    this.layout();
    this.resized = new ResizeObserver(this.layout);
    // The page grows when Monaco 9 arrives, which may be after it opens
    [this.$refs.scroller, this.$refs.page].forEach(el =>
      this.resized.observe(el)
    );
    // HyperCard opens a script with the insertion point at its start
    this.$nextTick(() => this.$refs.input.setSelectionRange(0, 0));
    if (refocus) this.$refs.songs.focus();
    refocus = false;
    this.join();
  },
  beforeUnmount() {
    this.halt();
    this.resized.disconnect();
    this.letGo();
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

    // The player ends what it was playing first, this window's own included,
    // so this window takes up playing only after
    play() {
      this.player.unlock();
      this.player.play(this.script, {
        onNote: this.onNote,
        onEnd: this.finish,
        onError: error => {
          this.finish();
          this.error = error;
          this.$refs.alert.open();
        }
      });
      this.reset();
      this.unmark();
      this.playing = true;
    },
    // Opened on the song the card is playing, it lights the note sounding and
    // marks the ones before it played, as if it had been open all along
    join() {
      this.unmark();
      this.catchingUp = true;
      this.joined = this.player.join(this.script, this.listener);
      this.catchingUp = false;
      this.playing = this.joined;
      if (this.joined) this.$nextTick(this.follow);
    },
    stop() {
      this.player.stop();
    },
    // The card's song plays on without this window; its own song ends, unless
    // the player has moved on to another window's
    letGo() {
      if (this.joined) {
        this.player.leave(this.listener);
        this.finish();
      } else if (this.playing) this.player.stop();
    },
    unmark() {
      this.played = {};
      this.seen = new Set();
    },
    finish() {
      this.playing = false;
      this.joined = false;
      this.reset();
    },
    reset() {
      this.current = null;
      this.activeSound = null;
      this.activeCalls = [];
      this.section = null;
      this.left = null;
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
      const top = lineOf(this.script, inner.start);
      const bottom = lineOf(this.script, inner.end);
      const at = lineOf(this.script, event.token.start);
      const marks = this.dividers.filter(row => row > top && row < bottom);
      const before = marks.filter(row => row <= at);
      const after = marks.filter(row => row > at).map(row => row - 1);
      this.section = {
        top,
        bottom,
        sent: Boolean(inner.from),
        part: marks.length
          ? [Math.max(top, ...before), Math.min(bottom, ...after)]
          : null
      };
      if (!this.catchingUp) this.$nextTick(this.follow);
    },

    // Brings in a sent handler whole when it fits, or else the part between
    // comment lines the note is in, and then holds still; otherwise turns the
    // page once the sounding note reaches the bottom fifth, so the lines coming
    // up stay readable, until the handler's end is in view
    follow() {
      const text = this.$refs.page;
      const el =
        text.querySelector(".is-current") ||
        text.querySelector(".sound.is-active");
      if (!el || !this.section) return;
      const s = this.$refs.scroller;
      const first = Math.round(s.scrollTop / this.line);
      const shown = Math.floor((s.clientHeight - this.inset) / this.line);
      const { top, bottom, sent, part } = this.section;
      const last = first + shown - 1;
      let row = first;
      if (sent && bottom - top < shown) {
        if (top < first || bottom > last) row = top;
      } else if (part && part[1] - part[0] < shown) {
        if (part[0] < first || part[1] > last) row = part[0];
      } else {
        const at = Math.round((el.offsetTop - this.inset) / this.line);
        const ahead = at > first + shown * 0.8 && bottom > last;
        if (at < first) row = this.backUp(at, shown);
        else if (at > last || ahead) row = Math.round(at - shown / 3);
      }
      this.left = this.section;
      row = Math.max(0, row);
      // Lines don't wrap, so a note may sit off to one side; a new line starts
      // back at the left margin
      const x = el.offsetLeft;
      let left = el.offsetTop === this.followed ? s.scrollLeft : 0;
      if (x < left || x + el.offsetWidth > left + s.clientWidth) {
        left = Math.max(0, x - s.clientWidth / 3);
        left = Math.round(left / this.char) * this.char;
      }
      this.followed = el.offsetTop;
      if (row !== first || left !== s.scrollLeft) {
        this.glide(row * this.line, left);
      }
    },
    // Going back up to a caller keeps the handler it last sent to in view
    // when both fit, so the two don't take turns; otherwise it shows as much
    // of the caller as fits from the sounding line to its end
    backUp(at, shown) {
      const { top, bottom } = this.section;
      const left = this.left;
      if (left && left.top > at && left.bottom - at < shown) {
        return Math.max(top, left.bottom - shown + 1);
      }
      return Math.max(top, Math.min(at - 1, bottom - shown + 1));
    },
    // Scrolls whole rows a frame, as holding a scroll arrow does, so the text
    // keeps to its rows on the way; sideways it moves a few characters a
    // frame. A longer way goes faster, so a far note shows while it sounds.
    glide(top, left) {
      this.halt();
      const s = this.$refs.scroller;
      const from = { top: s.scrollTop, left: s.scrollLeft };
      const rows = Math.round((top - from.top) / this.line);
      const chars = Math.round((left - from.left) / this.char);
      const steps = Math.max(Math.abs(rows), Math.ceil(Math.abs(chars) / 4));
      const frames = this.still.matches
        ? 1
        : Math.max(1, Math.min(steps, Math.ceil(2 * Math.sqrt(steps))));
      let frame = 0;
      const step = () => {
        frame++;
        if (frame === frames) {
          s.scrollTop = top;
          s.scrollLeft = left;
          return;
        }
        s.scrollTop =
          from.top + Math.round((rows * frame) / frames) * this.line;
        s.scrollLeft =
          from.left + Math.round((chars * frame) / frames) * this.char;
        this.gliding = requestAnimationFrame(step);
      };
      step();
    },
    halt() {
      cancelAnimationFrame(this.gliding);
    },

    edit(e) {
      this.letGo();
      this.played = {};
      this.$emit("edit", e.target.value);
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
    openMenu(e, menu) {
      // A touch holds on to the button it pressed; letting go lets a drag
      // reach the items, as a mouse does
      if (
        e.pointerId !== undefined &&
        e.target.hasPointerCapture(e.pointerId)
      ) {
        e.target.releasePointerCapture(e.pointerId);
      }
      const caret = this.$refs.input.selectionStart;
      this.handlerAt = Math.max(
        0,
        this.handlers.filter(h => h.start <= caret).length - 1
      );
      this.menu = menu;
    },
    download,
    // Yours is stored for its link; someone's shared song keeps its own
    async link() {
      const { song } = this;
      const path = this.editable ? await share(song) : song.shared.id;
      return `${location.origin}/${path}`;
    },
    async choose(song) {
      this.menu = null;
      if (song === this.song) return;
      refocus = document.activeElement === this.$refs.songs;
      this.$emit("choose", song);
      // The window that replaces this one mounts in this tick; Import… opens
      // a file picker instead, and nothing mounts
      await this.$nextTick();
      refocus = false;
    },
    jump(handler) {
      this.halt();
      const input = this.$refs.input;
      input.focus();
      input.setSelectionRange(handler.start, handler.start);
      this.$refs.scroller.scrollTop =
        lineOf(this.script, handler.start) * this.line;
      this.$refs.scroller.scrollLeft = 0;
      this.menu = null;
    },

    // Metrics change only with the window's size
    layout() {
      const style = getComputedStyle(this.$refs.input);
      this.line = parseFloat(style.lineHeight);
      // Monaco 9 sets every character 6 pixels wide
      this.char = (parseFloat(style.fontSize) * 6) / 9;
      this.inset = parseFloat(getComputedStyle(this.$refs.page).paddingTop);
      // Room below the last line, so even the end of the script stops on a row
      const room = (this.$refs.scroller.clientHeight - this.inset) % this.line;
      this.$refs.page.style.paddingBottom = `${room}px`;
    }
  }
};
</script>

<style lang="scss">
@use "sass:list";
@use "sass:string";
@use "../window" as *;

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

// HyperCard 2.4.1's script editor inside its window; the strip of extras above
// the bottom scroll bar is this version's own
.script-window {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  // HyperCard's header: Length, and Handlers keeping to the right edge as the
  // window is sized
  &__head {
    border-bottom: 0.1em solid;
    flex: none;
    height: 2.7em;
    position: relative;
  }

  &__body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  &__extras {
    align-items: center;
    border-top: 0.1em solid;
    display: flex;
    flex: none;
    gap: 0.8em;
    height: 5.6em;
    padding: 0 0.8em;
  }

  // In a box like the header's fields, 120 by 38 inside
  &__scope {
    border: 0.1em solid;
    flex: none;
    height: 4em;
    width: 12.2em;
  }

  &__controls {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.5em;
  }

  &__buttons {
    display: flex;
    gap: 0.8em;
  }

  &__bottom {
    display: flex;
    flex: none;
  }
}

.head__label span {
  display: block;
  @include geneva-9;
  white-space: nowrap;
}

.head__label {
  position: absolute;

  &.is-open {
    color: #fff;
  }
}

// A field in a box of its own, placed in Mac pixels like the labels, with
// its smaller type inside
.head__field {
  height: 1.4em;
  position: absolute;
  width: 12.8em;

  input {
    @include text-field;
    height: 100%;
    padding: 0 string.unquote("calc(0.2em / 0.9)");
  }
}

// The open menu's title turns over with the item under the pointer
.head__handlers {
  bottom: 0;
  position: absolute;
  right: 1.4em;
  top: 0;
  width: 7.1em;
}

.head__band {
  background: #000;
  height: 1.2em;
  left: -0.4em;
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
  // The stack's songs are read only, so their name sits in the song menu,
  // lined up with the items as the System lines up a pop-up's
  &--named {
    width: 15.1em;

    .head__label span {
      max-width: string.unquote("calc(12em / 0.9)");
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

// Scrolling stops only on whole rows, so the text keeps to the same lines
.script {
  flex: 1;
  overflow: scroll;
  scroll-padding-top: 0.3em;
  scroll-snap-type: y mandatory;
  @include no-scrollbar;

  // As wide as the longest line, so scrolling sideways stops at its end
  &__page {
    min-width: 100%;
    padding: 0.3em 0.6em 0 1.9em;
    position: relative;
    width: max-content;
  }

  &__rows {
    left: 0;
    position: absolute;
    top: 0.3em;

    i {
      display: block;
      height: string.unquote("round(1.1em, 1px)");
      scroll-snap-align: start;
    }
  }

  &__text,
  &__input {
    font-family: "Monaco 9";
    font-size: 0.9em;
    letter-spacing: 0;
    // Whole pixels, as Safari only scrolls by whole pixels
    line-height: string.unquote("round(11em / 9, 1px)");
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
    height: string.unquote("calc(100% - 0.3em / 0.9)");
    left: string.unquote("calc(1.9em / 0.9)");
    outline: none;
    overflow: hidden;
    padding: 0;
    position: absolute;
    resize: none;
    top: string.unquote("calc(0.3em / 0.9)");
    user-select: text;
    width: string.unquote("calc(100% - 2.5em / 0.9)");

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
      color: list.nth($colors, 2);
    }
  }
}

// The sounding note, in the script and in the legend
@each $pitch, $colors in $pitches {
  .p#{$pitch}.is-current {
    background: list.nth($colors, 1);
    color: list.nth($colors, 3);
  }
}

.legend {
  display: flex;
  font-family: "Monaco 9";
  font-size: 0.9em;
  gap: string.unquote("calc(0.2em / 0.9)");
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    line-height: string.unquote("calc(1.3em / 0.9)");
    min-width: string.unquote("calc(1.4em / 0.9)");
    padding: 0 string.unquote("calc(0.1em / 0.9)");
    text-align: center;
  }

  @each $pitch, $colors in $pitches {
    .p#{$pitch} {
      box-shadow: inset
        0
        string.unquote("calc(-0.3em / 0.9)")
        list.nth($colors, 1);
    }
  }
}
</style>
