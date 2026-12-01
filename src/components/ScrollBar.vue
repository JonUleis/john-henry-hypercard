<template>
  <div
    class="scrollbar"
    :class="[
      `scrollbar--${axis}`,
      { 'scrollbar--idle': !active, 'scrollbar--blank': blank }
    ]"
  >
    <button
      class="scrollbar__arrow"
      :aria-label="`Scroll ${ends[0]}`"
      @pointerdown.prevent="hold($event, -1)"
      @keydown.enter.space.prevent="nudge(-1)"
    >
      <svg viewBox="0 0 14 14">
        <path class="arrow__inside" :d="$options.chrome[ends[0]].interior" />
        <path :d="$options.chrome[ends[0]].frame" />
      </svg>
    </button>
    <div ref="track" class="scrollbar__track" @pointerdown="page">
      <div
        v-if="active"
        class="scrollbar__thumb"
        :style="{
          [axis === 'y' ? 'top' : 'left']: `calc(${at} * (100% - 1.6em))`
        }"
        @pointerdown="drag"
      />
    </div>
    <button
      class="scrollbar__arrow"
      :aria-label="`Scroll ${ends[1]}`"
      @pointerdown.prevent="hold($event, 1)"
      @keydown.enter.space.prevent="nudge(1)"
    >
      <svg viewBox="0 0 14 14">
        <path class="arrow__inside" :d="$options.chrome[ends[1]].interior" />
        <path :d="$options.chrome[ends[1]].frame" />
      </svg>
    </button>
  </div>
</template>

<script>
import art from "../hypercard/art.json";
import track from "../track";

// What a scroll bar reads and moves on the element it scrolls
const AXES = {
  y: {
    offset: "scrollTop",
    size: "scrollHeight",
    client: "clientHeight",
    thumb: "offsetHeight",
    ends: ["up", "down"]
  },
  x: {
    offset: "scrollLeft",
    size: "scrollWidth",
    client: "clientWidth",
    thumb: "offsetWidth",
    ends: ["left", "right"]
  }
};

// A System 7 scroll bar for one axis of `target`. Its arrows move it `step`
// pixels at a time; it tells its window when a hand takes over, as `grab`.
export default {
  name: "ScrollBar",
  emits: ["grab"],
  chrome: art.chrome,
  inject: { macWindow: { default: null } },
  props: {
    axis: { type: String, required: true },
    target: { type: HTMLElement, default: null },
    step: { type: Number, required: true }
  },
  data() {
    return { active: false, at: 0 };
  },
  computed: {
    // A window behind another shows only the bar's outline
    blank() {
      return Boolean(this.macWindow) && !this.macWindow.active;
    },
    ends() {
      return AXES[this.axis].ends;
    }
  },
  watch: {
    target: {
      immediate: true,
      handler(target, was) {
        if (was) {
          was.removeEventListener("scroll", this.measure);
          was.removeEventListener("wheel", this.wheel);
        }
        if (this.resized) this.resized.disconnect();
        if (!target) return;
        target.addEventListener("scroll", this.measure);
        target.addEventListener("wheel", this.wheel, { passive: false });
        // The content can grow without its scroller changing size
        this.resized = new ResizeObserver(this.measure);
        [target, target.firstElementChild].forEach(el => {
          if (el) this.resized.observe(el);
        });
      }
    }
  },
  created() {
    this.carried = 0;
  },
  beforeUnmount() {
    if (this.target) {
      this.target.removeEventListener("scroll", this.measure);
      this.target.removeEventListener("wheel", this.wheel);
    }
    if (this.resized) this.resized.disconnect();
    this.release();
  },
  methods: {
    scrollTo(position) {
      // `target` is the element this bar scrolls, not reactive data
      // eslint-disable-next-line vue/no-mutating-props
      this.target[AXES[this.axis].offset] = position;
    },
    scrollBy(distance) {
      this.scrollTo(this.target[AXES[this.axis].offset] + distance);
    },
    measure() {
      const s = this.target;
      const { offset, size, client } = AXES[this.axis];
      const range = s[size] - s[client];
      this.active = range > 0;
      this.at = range > 0 ? s[offset] / range : 0;
    },
    nudge(direction) {
      this.$emit("grab");
      this.scrollBy(direction * this.step);
    },
    // A held key repeats on its own; a held press needs a timer
    hold(e, direction) {
      this.nudge(direction);
      this.release();
      this.repeat = setTimeout(() => {
        this.repeat = setInterval(() => this.nudge(direction), 50);
      }, 300);
      track(e, { end: this.release });
    },
    // A Mac of the time scrolled only by whole lines, so a wheel or trackpad
    // steps once its movement adds up to one; phones keep their own swipe
    wheel(e) {
      const delta = this.axis === "y" ? e.deltaY : e.deltaX;
      // The other axis, or nothing to scroll, is left to the browser, which
      // may use a sideways swipe to go back
      if (e.ctrlKey || !delta || !this.active) return;
      e.preventDefault();
      this.$emit("grab");
      const { client } = AXES[this.axis];
      const scale = [1, this.step, this.target[client]][e.deltaMode];
      // A turn back starts over, rather than first paying off the way out
      const held = Math.sign(this.carried) === Math.sign(delta);
      const total = (held ? this.carried : 0) + delta * scale;
      const whole = Math.trunc(total / this.step);
      this.scrollBy(whole * this.step);
      this.carried = total - whole * this.step;
    },
    release() {
      clearTimeout(this.repeat);
      clearInterval(this.repeat);
    },
    page(e) {
      // A press on the thumb drags it instead
      if (e.target !== this.$refs.track) return;
      this.$emit("grab");
      const { client } = AXES[this.axis];
      const forward = this.along(e).at > this.at ? 1 : -1;
      this.scrollBy(forward * (this.target[client] - this.step));
    },
    // The stage turns 90° on phones held upright, so a track may run across
    // the screen, and a vertical one then runs right to left
    along(e) {
      const r = this.$refs.track.getBoundingClientRect();
      if (r.height > r.width) {
        return { at: (e.clientY - r.top) / r.height, length: r.height };
      }
      const from = this.axis === "y" ? r.right - e.clientX : e.clientX - r.left;
      return { at: from / r.width, length: r.width };
    },
    drag(e) {
      this.$emit("grab");
      const s = this.target;
      const { offset, size, client, thumb } = AXES[this.axis];
      const start = this.along(e);
      const from = s[offset];
      const length = e.target[thumb];
      track(e, {
        move: m => {
          const moved = (this.along(m).at - start.at) * start.length;
          const span = Math.max(1, start.length - length);
          this.scrollTo(from + (moved / span) * (s[size] - s[client]));
        }
      });
    }
  }
};
</script>

<style lang="scss">
@use "../window" as *;

// System 7's 25% gray, lined up with the window's content as QuickDraw lines
// up a pattern
$dots: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='2'%3E%3Cpath d='M0 0h1v1H0zM2 1h1v1H2z'/%3E%3C/svg%3E");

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
    flex: 1;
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

    &:last-child {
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

  &--blank > * {
    visibility: hidden;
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
</style>
