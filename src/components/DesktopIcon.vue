<template>
  <button
    class="desktop-icon"
    :class="{ 'is-selected': selected }"
    @pointerdown="touch = $event.pointerType === 'touch'"
    @click="click"
    @keydown.enter.prevent="$emit('open')"
  >
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path class="desktop-icon__inside" :d="icon.interior" />
      <path :d="icon.frame" />
    </svg>
    <span :title="label">{{ label }}</span>
  </button>
</template>

<script>
// A Finder icon: a click selects it and a double-click opens it. A touch
// screen has no double-click, so there a tap on the selected icon opens it.
export default {
  name: "DesktopIcon",
  emits: ["open"],
  props: {
    icon: { type: Object, required: true },
    label: { type: String, required: true }
  },
  data() {
    return { selected: false, touch: false };
  },
  beforeUnmount() {
    window.removeEventListener("pointerdown", this.elsewhere);
  },
  methods: {
    click(e) {
      if (e.detail > 1 || (this.selected && this.touch)) {
        this.$emit("open");
      }
      if (this.selected) return;
      this.selected = true;
      window.addEventListener("pointerdown", this.elsewhere);
    },
    elsewhere(e) {
      if (this.$el.contains(e.target)) return;
      this.selected = false;
      window.removeEventListener("pointerdown", this.elsewhere);
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

// Positions in Mac pixels of 0.1em, as on the card
.desktop-icon {
  @extend %bare-button;
  align-items: center;
  color: #000;
  display: flex;
  flex-direction: column;
  width: $icon-width;

  svg {
    display: block;
    fill: #000;
    height: 3.2em;
    shape-rendering: crispEdges;
    width: 3.2em;
  }

  &__inside {
    fill: #fff;
  }

  // A long name ends in an ellipsis rather than running off the screen
  span {
    background: #fff;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    @include geneva-9;
    padding: 0 string.unquote("calc(0.2em / 0.9)");
    position: relative;
    white-space: nowrap;
  }

  &:focus {
    outline: none;
  }

  &:focus-visible span {
    outline: 0.1em dotted;
  }

  // Selected, the Finder inverts the icon within its outline, and its name
  &.is-selected {
    svg {
      fill: #fff;
    }

    .desktop-icon__inside {
      fill: #000;
    }

    span {
      background: #000;
      color: #fff;
    }
  }
}
</style>
