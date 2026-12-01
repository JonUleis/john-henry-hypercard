<template>
  <ul
    class="popup-menu"
    role="menu"
    :class="{ 'is-tall': tall }"
    :style="{
      ...at(x - shift.x, top + shift.y),
      maxHeight: tall,
      paddingBottom: below
    }"
  >
    <template v-for="(item, i) in items" :key="i">
      <li
        v-if="item"
        role="menuitem"
        :class="{ 'is-current': i === current, 'is-hover': i === hover }"
        @pointerenter="enter($event, i)"
      >
        {{ item.label }}
      </li>
      <li
        v-else
        role="separator"
        class="popup-menu__rule"
        @pointerenter="enter($event, null)"
      />
    </template>
  </ul>
</template>

<script>
import { at, unit } from "../mac";

// Where an element sits on the stage, before the stage turns on phones
function onStage(el) {
  let x = 0;
  let y = 0;
  for (; el && !el.classList.contains("stage"); el = el.offsetParent) {
    x += el.offsetLeft;
    y += el.offsetTop;
  }
  return { x, y };
}

const ROW = 12;
// A tick of the Mac's clock, 1/60.15 s
const TICK = 1000 / 60.15;

// A pop-up menu opened over its button at (x, y), the current item under the
// pointer, as System 7 opens one. `items` are { label, value }, or null for a
// dividing line.
export default {
  name: "PopupMenu",
  emits: ["choose", "close"],
  inject: ["macWindow"],
  props: {
    items: { type: Array, required: true },
    current: { type: Number, default: 0 },
    x: { type: Number, required: true },
    y: { type: Number, required: true }
  },
  data() {
    return {
      hover: this.current,
      shift: { x: 0, y: 0 },
      tall: null,
      below: null,
      blinking: false
    };
  },
  created() {
    // Whether the press that opened it is still down, the item first under the
    // pointer, and whether it has since dragged onto another
    this.held = true;
    this.under = undefined;
    this.dragged = false;
  },
  computed: {
    top() {
      return this.y - this.current * ROW;
    }
  },
  mounted() {
    // Placed as the System's MDEF places one: moved a row at a time until it
    // fits on the screen the windows share, 2 pixels from the top and 5 from
    // the bottom; one taller than that fills the screen and scrolls, the
    // current item still under the pointer, though that leaves blank below
    const k = unit(this.$el);
    const win = this.macWindow.$el;
    const screen = this.macWindow.bounds();
    const menu = onStage(this.$el);
    const left = menu.x / k;
    const top = menu.y / k;
    const height = this.$el.offsetHeight / k;
    const over =
      left + (this.$el.offsetWidth - onStage(win).x - win.offsetWidth) / k;
    const high = screen.top + 2;
    const low = screen.bottom - 5;
    let moved = top;
    if (height <= low - high) {
      if (moved < high) while (moved < high) moved += ROW;
      else while (moved + height > low) moved -= ROW;
    } else {
      while (moved < high) moved += ROW;
      let bottom = moved;
      while (bottom + ROW <= low) bottom += ROW;
      this.tall = `${(bottom - moved) / 10}em`;
      // Blank below the last item, so it scrolls that far
      this.below = `${Math.max(0, bottom - top - height) / 10}em`;
      this.$nextTick(() => {
        this.$el.scrollTop = (moved - top) * k;
      });
    }
    this.shift = {
      x: Math.max(0, Math.ceil(over) + 3),
      y: Math.round(moved - top)
    };
    window.addEventListener("pointerup", this.release);
    // The press or key that opened it is still on its way up to the window
    this.listen = setTimeout(() => {
      window.addEventListener("pointerdown", this.press);
      window.addEventListener("keydown", this.key);
    });
  },
  beforeUnmount() {
    clearTimeout(this.listen);
    clearTimeout(this.blink);
    window.removeEventListener("pointerdown", this.press);
    window.removeEventListener("pointerup", this.release);
    window.removeEventListener("keydown", this.key);
  },
  methods: {
    at,
    // The chosen item blinks three times, the Menu Manager's default, three
    // ticks dark and three lit
    choose(i) {
      if (this.blinking) return;
      this.blinking = true;
      const flip = n => {
        if (n === 6) return this.$emit("choose", this.items[i].value);
        this.hover = n % 2 ? i : null;
        this.blink = setTimeout(flip, 3 * TICK, n + 1);
      };
      flip(0);
    },
    // Dragging onto another item makes the release choose it, as System 7's
    // menus did
    enter(e, i) {
      if (this.blinking) return;
      this.hover = i;
      if (this.under === undefined) this.under = i;
      else if (e.buttons && i !== this.under) this.dragged = true;
    },
    // A click leaves the menu open, as Mac OS 8's did, for the next click to
    // choose: a release straight away would pick whatever item a menu moved to
    // fit the screen had put under the pointer. After that, a release on an
    // item chooses it and one anywhere else closes the menu.
    // A press after it opened is a new one, even if the opening release came
    // before the menu could see it
    press() {
      this.held = false;
    },
    // Opened from the keyboard, the arrow keys move through the items, Return
    // or Space chooses one and Escape closes it
    key(e) {
      if (this.blinking) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        const n = this.items.length;
        let i = this.hover === null ? this.current : this.hover;
        do i = (i + step + n) % n;
        while (!this.items[i]);
        this.hover = i;
        this.$el.children[i].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (this.items[this.hover]) this.choose(this.hover);
      } else if (e.key === "Escape" || e.key === "Tab") {
        this.$emit("close");
      }
    },
    release(e) {
      if (this.blinking) return;
      const opening = this.held && !this.dragged;
      this.held = false;
      if (opening) return;
      const item = e.target.closest && e.target.closest("li");
      const i = [...this.$el.children].indexOf(item);
      if (i >= 0 && this.items[i]) this.choose(i);
      else this.$emit("close");
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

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
    @include geneva-9;
    display: block;
    padding: 0 1em 0 string.unquote("calc(1.2em / 0.9)");
    position: relative;
    white-space: nowrap;

    &.is-hover {
      background: #000;
      color: #fff;
    }

    &.is-current::before {
      content: "•";
      left: string.unquote("calc(0.2em / 0.9)");
      position: absolute;
    }
  }

  // Scrolling would clip the shadow and carry it along, so only a menu taller
  // than the screen scrolls, with a shadow of its own
  &.is-tall {
    box-shadow: 0.1em 0.1em #000;
    overflow-y: auto;
    @include no-scrollbar;

    &::after {
      display: none;
    }
  }

  // The Menu Manager's dotted line between groups, a row high
  &__rule {
    height: string.unquote("calc(1.2em / 0.9)");

    &::after {
      background: linear-gradient(90deg, #000 50%, transparent 0) 0 0 /
        string.unquote("calc(0.2em / 0.9)") 100%;
      content: "";
      height: string.unquote("calc(0.1em / 0.9)");
      left: 0;
      position: absolute;
      right: 0;
      top: string.unquote("calc(0.6em / 0.9)");
    }
  }
}
</style>
