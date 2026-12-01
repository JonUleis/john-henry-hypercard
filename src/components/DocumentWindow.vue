<template>
  <div class="doc">
    <div ref="text" class="doc__text">
      <div ref="page" class="doc__page">
        <slot />
      </div>
    </div>
    <div class="doc__side">
      <scroll-bar axis="y" :target="text" :step="line" />
      <size-box />
    </div>
  </div>
</template>

<script>
import { unit } from "../mac";
import ScrollBar from "./ScrollBar.vue";
import SizeBox from "./SizeBox.vue";

// A text document, set as TeachText set one: Geneva 9, Chicago headings and
// Monaco code, on 12-pixel lines that it scrolls a line at a time
export default {
  name: "DocumentWindow",
  components: { ScrollBar, SizeBox },
  data() {
    return { text: null, line: 12 };
  },
  mounted() {
    this.text = this.$refs.text;
    this.measure();
    this.resized = new ResizeObserver(this.measure);
    this.resized.observe(this.$refs.text);
  },
  beforeUnmount() {
    this.resized.disconnect();
  },
  methods: {
    // Every block keeps to lines of Geneva 9, and the part of a line left at
    // the foot lets the last of them stop on a line too, as TeachText stopped
    measure() {
      this.line = unit(this.$el) * 12;
      const room = this.$refs.text.clientHeight % this.line;
      this.$refs.page.style.paddingBottom = `${room}px`;
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

.doc {
  display: flex;
  flex: 1;
  min-height: 0;

  &__text {
    flex: 1;
    overflow-x: hidden;
    overflow-y: scroll;
    @include no-scrollbar;
  }

  &__page {
    @include geneva-9;
    padding: 0 string.unquote("calc(0.8em / 0.9)");

    // A heading and the space under it take two lines
    h2 {
      font: normal string.unquote("calc(1.2em / 0.9)") / 1.25 "Chicago 12";
      margin: 0 0 string.unquote("calc(0.9em / 1.2)");
    }

    p,
    dl {
      margin: 0 0 string.unquote("calc(1.2em / 0.9)");
    }

    > :last-child {
      margin-bottom: 0;
    }

    b {
      font-weight: normal;
      text-decoration: underline;
    }

    // Examples stand indented, and code in a sentence is set the same way,
    // without its own line height pushing the lines apart
    code {
      font-family: "Monaco 9";
      line-height: 0;
    }

    pre {
      font: 1em / string.unquote("calc(12 / 9)") "Monaco 9";
      margin: 0 0 0 string.unquote("calc(1.2em / 0.9)");
      white-space: pre;
    }

    dl {
      display: grid;
      gap: 0 string.unquote("calc(1.2em / 0.9)");
      grid-template-columns: auto 1fr;
    }

    dt {
      font-weight: normal;
      text-decoration: underline;
    }

    dd {
      margin: 0;
    }
  }

  &__side {
    display: flex;
    flex: none;
    flex-direction: column;

    .scrollbar--y {
      flex: 1;
    }
  }
}
</style>
