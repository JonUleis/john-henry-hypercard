<template>
  <dialog
    ref="dialog"
    class="alert open-dialog"
    aria-labelledby="open-dialog-prompt"
    @close="closed"
  >
    <p id="open-dialog-prompt" class="open-dialog__prompt">Open a song:</p>
    <div class="open-dialog__main">
      <div class="open-dialog__box">
        <ul
          ref="list"
          class="open-dialog__list"
          role="listbox"
          tabindex="0"
          aria-labelledby="open-dialog-prompt"
          autofocus
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="choose('open')"
        >
          <li
            v-for="(item, i) in songs"
            :key="i"
            role="option"
            :aria-selected="String(i === picked)"
            :class="{ 'is-picked': i === picked }"
            @pointerdown="touch = $event.pointerType === 'touch'"
            @click="pick(i)"
            @dblclick="choose('open')"
          >
            {{ item.label }}
          </li>
        </ul>
        <scroll-bar axis="y" :target="list" :step="step" />
      </div>
      <form method="dialog" class="open-dialog__buttons">
        <button class="mac-btn mac-btn--default" value="open">Open</button>
        <button class="mac-btn" value="new">New</button>
        <button class="mac-btn" value="cancel">Cancel</button>
      </form>
    </div>
  </dialog>
</template>

<script>
import { unit } from "../mac";
import snap from "../snap";
import ScrollBar from "./ScrollBar.vue";

// Standard File's Open dialog, the way a Mac application of the time opened
// a document: a list of the songs, then Open, New or Cancel. It emits `open`
// with the song picked, or `fresh` for a new one.
export default {
  name: "OpenDialog",
  components: { ScrollBar },
  props: {
    // The editor's song menu items; its dividing line has no place in a list
    items: { type: Array, required: true }
  },
  data() {
    return { picked: 0, touch: false, list: null, step: 16 };
  },
  computed: {
    songs() {
      return this.items.filter(Boolean);
    }
  },
  mounted() {
    this.list = this.$refs.list;
    window.addEventListener("resize", this.snap);
  },
  beforeDestroy() {
    window.removeEventListener("resize", this.snap);
  },
  methods: {
    async open(song) {
      this.picked = Math.max(
        0,
        this.songs.findIndex(item => item.value === song)
      );
      // Escape closes it as Cancel would
      this.$refs.dialog.returnValue = "";
      this.$refs.dialog.showModal();
      await this.$nextTick();
      this.step = unit(this.$el) * 16;
      this.reveal();
      this.snap();
    },
    // A touch screen has no double-click, so there a tap on the picked song
    // opens it
    pick(i) {
      if (i === this.picked && this.touch) this.choose("open");
      this.picked = i;
    },
    move(by) {
      this.picked = Math.min(
        this.songs.length - 1,
        Math.max(0, this.picked + by)
      );
      this.$nextTick(this.reveal);
    },
    reveal() {
      this.$refs.list.children[this.picked].scrollIntoView({
        block: "nearest"
      });
    },
    choose(value) {
      this.$refs.dialog.close(value);
    },
    closed() {
      const value = this.$refs.dialog.returnValue;
      if (value === "open") this.$emit("open", this.songs[this.picked].value);
      if (value === "new") this.$emit("fresh");
    },
    snap() {
      snap(this.$refs.dialog);
    }
  }
};
</script>

<style lang="scss">
// Nested under .alert to outrank its paragraph and form rules
.alert.open-dialog {
  padding: 1.2em 1.6em 1.6em;
  text-align: left;
  width: fit-content;

  .open-dialog__prompt {
    margin: 0 0 calc(0.6em / 1.2);
  }

  .open-dialog__main {
    display: flex;
    gap: 1.6em;
  }

  // Eight rows of Chicago, and the scroll bar sharing the box's frame
  .open-dialog__box {
    border: 0.1em solid;
    display: flex;
    height: 13em;
    width: 24em;
  }

  .open-dialog__list {
    flex: 1;
    list-style: none;
    margin: 0;
    outline: none;
    overflow: scroll;
    padding: 0;
    position: relative;
    scrollbar-width: none;

    li {
      font-size: 1.2em;
      height: calc(1.6em / 1.2);
      line-height: calc(1.6em / 1.2);
      overflow: hidden;
      padding: 0 calc(0.4em / 1.2);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .is-picked {
      background: #000;
      color: #fff;
    }
  }

  // Open beside the list's top and Cancel at its foot
  .open-dialog__buttons {
    flex-direction: column;
    justify-content: space-between;
    padding: 0.2em 0.3em;

    .mac-btn {
      width: 7em;
    }
  }
}
</style>
