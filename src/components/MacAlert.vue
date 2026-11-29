<template>
  <dialog
    ref="dialog"
    class="alert"
    aria-labelledby="alert-message"
    @close="closed"
  >
    <p id="alert-message">{{ message }}</p>
    <form method="dialog">
      <button class="mac-btn mac-btn--default" autofocus>OK</button>
    </form>
  </dialog>
</template>

<script>
import snap from "../snap";

export default {
  name: "MacAlert",
  props: {
    message: { type: String, required: true }
  },
  beforeDestroy() {
    window.removeEventListener("resize", this.snap);
  },
  methods: {
    async open() {
      this.$refs.dialog.showModal();
      await this.$nextTick();
      this.snap();
      window.addEventListener("resize", this.snap);
    },
    closed() {
      window.removeEventListener("resize", this.snap);
      this.$emit("close");
    },
    snap() {
      snap(this.$refs.dialog);
    }
  }
};
</script>

<style lang="scss">
.mac-btn {
  background: none;
  border: 0.1em solid;
  color: inherit;
  font: inherit;
  margin: 0;
  border-radius: 0.6em;
  flex: none;
  font-size: 1.2em;
  height: calc(2em / 1.2);
  line-height: 1;
  min-width: calc(5.8em / 1.2);
  padding: 0 calc(0.8em / 1.2);

  &:active:not(:disabled) {
    background: #000;
    color: #fff;
  }

  &:disabled {
    border-color: #999;
    color: #999;
  }

  &--default {
    box-shadow: 0 0 0 0.2em #fff, 0 0 0 0.5em #000;
  }
}

.alert {
  background: #fff;
  border: 0.1em solid;
  box-shadow: inset 0 0 0 0.2em #fff, inset 0 0 0 0.3em #000, 0.1em 0.1em #000;
  color: #000;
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
    margin: 0;
  }

  p {
    font-size: 1.2em;
    line-height: 1.25;
    margin: 0 0 calc(1.4em / 1.2);
  }

  .mac-btn {
    display: block;
    margin-left: auto;
  }
}
</style>
