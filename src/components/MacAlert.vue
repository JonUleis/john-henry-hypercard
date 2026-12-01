<template>
  <dialog ref="dialog" class="alert" :aria-labelledby="id" @close="closed">
    <p :id="id">{{ message }}</p>
    <slot />
    <form method="dialog">
      <slot name="buttons" />
      <button
        v-if="confirm"
        class="mac-btn mac-btn--default"
        value="cancel"
        autofocus
      >
        Cancel
      </button>
      <button
        class="mac-btn"
        :class="{ 'mac-btn--default': !confirm }"
        value="confirm"
        :autofocus="!confirm"
      >
        {{ confirm || "OK" }}
      </button>
    </form>
  </dialog>
</template>

<script>
import { useId } from "vue";
import snap from "../snap";

export default {
  name: "MacAlert",
  emits: ["close"],
  props: {
    message: { type: String, required: true },
    // An action that can't be undone, named on its button beside Cancel,
    // which stays the default so Return can't do it by mistake
    confirm: { type: String, default: "" }
  },
  // Several alerts can be in the page at once, each labeled by its own message
  setup() {
    return { id: useId() };
  },
  beforeUnmount() {
    window.removeEventListener("resize", this.snap);
  },
  methods: {
    async open() {
      // Escape closes it as Cancel would
      this.$refs.dialog.returnValue = "";
      this.$refs.dialog.showModal();
      await this.$nextTick();
      this.snap();
      window.addEventListener("resize", this.snap);
    },
    closed() {
      window.removeEventListener("resize", this.snap);
      this.$emit("close", this.$refs.dialog.returnValue === "confirm");
    },
    snap() {
      snap(this.$refs.dialog);
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

.mac-btn {
  @extend %bare-button;
  border: 0.1em solid;
  border-radius: 0.6em;
  flex: none;
  font-size: 1.2em;
  height: string.unquote("calc(2em / 1.2)");
  line-height: 1;
  min-width: string.unquote("calc(5.8em / 1.2)");
  padding: 0 string.unquote("calc(0.8em / 1.2)");

  &:active:not(:disabled) {
    background: #000;
    color: #fff;
  }

  &:disabled {
    border-color: #999;
    color: #999;
  }

  // Its heavy outline already says Return presses it
  &--default {
    box-shadow:
      0 0 0 0.2em #fff,
      0 0 0 0.5em #000;
    outline: none;
  }
}

.alert {
  background: #fff;
  border: 0.1em solid;
  box-shadow:
    inset 0 0 0 0.2em #fff,
    inset 0 0 0 0.3em #000,
    0.1em 0.1em #000;
  color: #000;
  outline: none;
  padding: 1.5em 1.9em 1.9em;
  width: 30em;

  &:modal {
    overscroll-behavior: contain;
  }

  &::backdrop {
    background: transparent;
    overflow: hidden;
    overscroll-behavior: contain;
  }

  // The top layer sits outside the card, so it has to turn with it on phones
  .mobile & {
    @media (max-aspect-ratio: 1/1) {
      transform: rotate(90deg);
    }
  }

  form {
    display: flex;
    gap: 1.2em;
    justify-content: flex-end;
    margin: 0;
  }

  p {
    @include chicago-12;
    margin: 0 0 string.unquote("calc(1.4em / 1.2)");
    text-align: left;
    white-space: pre-line;
  }
}
</style>
