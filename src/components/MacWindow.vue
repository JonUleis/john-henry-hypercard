<template>
  <div
    class="mac-window"
    :class="{ 'is-inactive': !active }"
    :style="sized(rect)"
    @pointerdown.capture="$emit('front')"
  >
    <div class="mac-window__title" @pointerdown="drag">
      <button
        v-if="closable"
        class="mac-window__close"
        aria-label="Close"
        @click="$emit('close')"
      >
        <svg viewBox="0 0 9 9"><path :d="$options.chrome.pressed" /></svg>
      </button>
      <slot name="title">
        <span class="mac-window__name">{{ title }}</span>
      </slot>
      <button
        v-if="zoomable"
        class="mac-window__zoom"
        aria-label="Zoom"
        @click="zoom"
      >
        <svg viewBox="0 0 9 9"><path :d="$options.chrome.pressed" /></svg>
      </button>
    </div>
    <slot />
    <span
      v-if="resizable"
      class="mac-window__grow"
      aria-hidden="true"
      @pointerdown.prevent="resize"
    />
    <span v-if="ghost" class="mac-window__ghost" :style="ghostBox" />
  </div>
</template>

<script>
import art from "../hypercard/art.json";
import { box, clamp, unit } from "../mac";
import track from "../track";

const same = (a, b) => ["x", "y", "w", "h"].every(k => a[k] === b[k]);

// A System 7 document window. Its rect is in Mac pixels on the stage, and
// it moves and sizes as the Finder did: an outline follows the pointer, and the
// window follows the outline once the button lifts.
export default {
  name: "MacWindow",
  emits: ["front", "close", "update:rect"],
  chrome: art.chrome,
  props: {
    title: { type: String, default: "" },
    // Only the front window is active
    active: { type: Boolean, default: true },
    rect: { type: Object, required: true },
    closable: { type: Boolean, default: true },
    zoomable: { type: Boolean, default: true },
    resizable: { type: Boolean, default: false },
    // Something on the desktop it must leave uncovered, to its right
    clear: { type: HTMLElement, default: null },
    // The least that keeps a few lines of a window's content in view
    min: { type: Object, default: () => ({ w: 200, h: 120 }) }
  },
  // Lets the scroll bars and size box inside know when it's behind another
  provide() {
    return { macWindow: this };
  },
  data() {
    return { ghost: null };
  },
  computed: {
    // The outline sits on the window's border, which offsets its children
    ghostBox() {
      const { x, y, w, h } = this.ghost;
      return this.sized({
        x: x - this.rect.x - 1,
        y: y - this.rect.y - 1,
        w,
        h
      });
    }
  },
  mounted() {
    // A smaller viewport, or a stage drawn smaller, can leave it out of reach
    this.resized = new ResizeObserver(() => this.place(this.rect));
    [document.documentElement, this.$el.offsetParent].forEach(el =>
      this.resized.observe(el)
    );
  },
  beforeUnmount() {
    this.resized.disconnect();
  },
  methods: {
    sized({ x, y, w, h }) {
      return box({ x, y, width: w, height: h });
    },
    // Maps the screen onto the stage, which turns 90° on phones held upright
    toStage() {
      const parent = this.$el.offsetParent;
      const r = parent.getBoundingClientRect();
      const turned =
        r.width > r.height !== parent.offsetWidth > parent.offsetHeight;
      const k =
        ((turned ? r.height : r.width) / parent.offsetWidth) * unit(parent);
      return (x, y) =>
        turned
          ? [(y - r.top) / k, (r.right - x) / k]
          : [(x - r.left) / k, (y - r.top) / k];
    },
    // The viewport, in whole Mac pixels on the stage
    bounds() {
      const map = this.toStage();
      const [ax, ay] = map(0, 0);
      const { clientWidth, clientHeight } = document.documentElement;
      const [bx, by] = map(clientWidth, clientHeight);
      const c = this.clear?.getBoundingClientRect();
      // The icons' edge nearest the card, whichever way the stage is turned
      const right = c
        ? Math.min(map(c.left, c.top)[0], map(c.right, c.bottom)[0])
        : Math.max(ax, bx);
      return {
        left: Math.ceil(Math.min(ax, bx)),
        top: Math.ceil(Math.min(ay, by)),
        right: Math.floor(right),
        bottom: Math.floor(Math.max(ay, by))
      };
    },
    // Keeps the whole window, shadow and all, on screen; a window larger than
    // the screen keeps its title bar there
    clamp(rect, b = this.bounds()) {
      return {
        ...rect,
        x: clamp(rect.x, b.left, b.right - rect.w - 1),
        y: clamp(rect.y, b.top, b.bottom - rect.h - 1)
      };
    },
    place(rect) {
      const placed = this.clamp(rect);
      if (!same(placed, this.rect)) this.$emit("update:rect", placed);
    },
    follow(e, outline) {
      if (e.button) return;
      e.preventDefault();
      const map = this.toStage();
      const [sx, sy] = map(e.clientX, e.clientY);
      // Moved or sized by hand, a zoomed window is the size it's at, and its
      // zoom box fills the screen again, as System 7's did
      const from = { ...this.rect };
      delete from.home;
      const b = this.bounds();
      track(e, {
        move: m => {
          const [mx, my] = map(m.clientX, m.clientY);
          const ghost = outline(
            from,
            Math.round(mx - sx),
            Math.round(my - sy),
            b
          );
          if (!this.ghost || !same(ghost, this.ghost)) this.ghost = ghost;
        },
        end: lifted => {
          if (lifted && this.ghost) this.place(this.ghost);
          this.ghost = null;
        }
      });
    },
    drag(e) {
      if (e.target.closest("button")) return;
      this.follow(e, (from, dx, dy, b) =>
        this.clamp({ ...from, x: from.x + dx, y: from.y + dy }, b)
      );
    },
    resize(e) {
      this.follow(e, (from, dx, dy, b) => ({
        ...from,
        w: clamp(from.w + dx, this.min.w, b.right - from.x - 1),
        h: clamp(from.h + dy, this.min.h, b.bottom - from.y - 1)
      }));
    },
    // Fills the screen, short of a margin, and goes back where it was; the
    // rect carries where that is, so it outlasts the window closing
    zoom() {
      const b = this.bounds();
      const full = {
        x: b.left + 2,
        y: b.top + 2,
        w: Math.max(this.min.w, b.right - b.left - 5),
        h: Math.max(this.min.h, b.bottom - b.top - 5)
      };
      const { home, ...rect } = this.rect;
      if (home) this.place(home);
      else this.$emit("update:rect", { ...full, home: rect });
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

.mac-window {
  background: #fff;
  border: 0.1em solid;
  box-shadow: 0.1em 0.1em #000;
  display: flex;
  flex-direction: column;
  position: absolute;
  text-align: left;

  &__title {
    @include title-bar;
    display: flex;
    flex: none;
    justify-content: center;
    padding: 0 2.4em;
    touch-action: none;
    white-space: nowrap;
  }

  &__name {
    @include chicago-12;
    background: #fff;
    margin-top: string.unquote("calc(0.1em / 1.2)");
    min-width: 0;
    overflow: hidden;
    padding: 0 string.unquote("calc(0.6em / 1.2)");
    position: relative;
    text-overflow: ellipsis;
  }

  &__close,
  &__zoom {
    @extend %bare-button;
    z-index: 1;

    // Held down, a box shows a burst in place of what it holds
    svg {
      display: none;
      height: 0.9em;
      shape-rendering: crispEdges;
      width: 0.9em;
    }

    &:active {
      &::before {
        display: none;
      }

      svg {
        display: block;
      }
    }
  }

  &__close {
    @include title-box;
    left: 0.8em;
  }

  &__zoom {
    @include zoom-box;
    right: 0.8em;
  }

  // Over the size box its content draws in the corner
  &__grow {
    bottom: 0;
    height: 1.5em;
    position: absolute;
    right: 0;
    touch-action: none;
    width: 1.5em;
  }

  &__ghost {
    @include drag-outline;
  }

  // Behind another window, System 7 drops the title bar's stripes and boxes;
  // its scroll bars and size box empty themselves
  &.is-inactive {
    .mac-window__title::before {
      display: none;
    }

    .mac-window__close,
    .mac-window__zoom {
      visibility: hidden;
    }
  }
}
</style>
