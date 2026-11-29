<template>
  <nav class="desktop">
    <desktop-icon
      v-for="item in icons"
      :key="item.key"
      :icon="art.desktop[item.icon]"
      :label="item.label"
      @open="item.open"
    />
  </nav>
</template>

<script>
import art from "../hypercard/art.json";
import DesktopIcon from "./DesktopIcon.vue";

// The Finder's column of desktop icons
export default {
  name: "IconColumn",
  components: { DesktopIcon },
  props: {
    icons: { type: Array, required: true }
  },
  data() {
    return { art: Object.freeze(art) };
  }
};
</script>
