<template>
  <svg class="size-box" viewBox="0 0 14 14" aria-hidden="true">
    <path v-if="!macWindow || macWindow.active" :d="$options.path" />
  </svg>
</template>

<script>
import art from "../hypercard/art.json";

// The size box, where a window's scroll bars meet in its corner; the window
// itself does the sizing, and blanks it while behind another
export default {
  name: "SizeBox",
  inject: { macWindow: { default: null } },
  path: art.chrome.size
};
</script>

<style lang="scss">
.size-box {
  border-left: 0.1em solid;
  border-top: 0.1em solid;
  box-sizing: content-box;
  display: block;
  flex: none;
  height: 1.4em;
  shape-rendering: crispEdges;
  width: 1.4em;
}
</style>
